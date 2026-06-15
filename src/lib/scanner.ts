import { createReadStream, promises as fs } from "node:fs";
import type { Dirent } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { parseWebStream } from "music-metadata";
import { prisma } from "./prisma";
import { MUSIC_ROOT, getMimeType, isAllowedAudio } from "./config";

/**
 * Read an audio file's duration (seconds) without loading it fully into memory.
 * Uses a streaming tokenizer, so only the header (and as much as the format
 * requires) is read. Returns 0 if the file can't be parsed.
 */
async function readDuration(absPath: string, size: number): Promise<number> {
  const nodeStream = createReadStream(absPath);
  try {
    const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream<Uint8Array>;
    const metadata = await parseWebStream(
      webStream,
      { size, path: absPath, mimeType: getMimeType(absPath) },
      { duration: true }
    );
    return metadata.format.duration ?? 0;
  } catch {
    return 0;
  } finally {
    nodeStream.destroy();
  }
}

export interface ScanResult {
  indexed: number;
  removed: number;
  total: number;
  errors: number;
}

/** Recursively collect every file path under `dir`. Symlinks are not followed. */
async function walk(dir: string): Promise<string[]> {
  const found: string[] = [];
  let entries: Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    // Directory unreadable / missing — treat as empty rather than crashing.
    return found;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...(await walk(full)));
    } else if (entry.isFile()) {
      found.push(full);
    }
  }
  return found;
}

/** Turn a file path into a human-friendly display name (filename without ext). */
function deriveDisplayName(filePath: string): string {
  const base = path.basename(filePath, path.extname(filePath)).trim();
  return base.length > 0 ? base : path.basename(filePath);
}

/** Normalize an absolute path under MUSIC_ROOT to a POSIX relative key. */
function toRelativeKey(absPath: string): string {
  return path.relative(MUSIC_ROOT, absPath).split(path.sep).join("/");
}

/**
 * Strip directories and characters that are unsafe on Windows/POSIX from a
 * proposed file name, returning just a safe stem (no extension). Spaces and
 * hyphens are preserved so display names stay readable.
 */
export function sanitizeBaseName(name: string): string {
  const base = name.replace(/^.*[\\/]/, ""); // drop any path component
  const dot = base.lastIndexOf(".");
  const stem = (dot > 0 ? base.slice(0, dot) : base)
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_") // illegal on Windows + control chars
    .replace(/\s+/g, " ") // collapse whitespace
    .replace(/^\.+/, "") // no leading dots
    .trim()
    .slice(0, 120);
  return stem.length > 0 ? stem : "track";
}

/**
 * Reserve a non-colliding absolute path directly under MUSIC_ROOT for
 * `<stem><ext>`, appending " (n)" as needed. Creates MUSIC_ROOT if missing.
 */
export async function reservePath(stem: string, ext: string): Promise<string> {
  const safeExt = (ext.startsWith(".") ? ext : `.${ext}`).toLowerCase();
  await fs.mkdir(MUSIC_ROOT, { recursive: true });
  let candidate = path.join(MUSIC_ROOT, `${stem}${safeExt}`);
  let i = 1;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      await fs.access(candidate);
      candidate = path.join(MUSIC_ROOT, `${stem} (${i++})${safeExt}`);
    } catch {
      return candidate;
    }
  }
}

/**
 * Index a single file that already exists on disk under MUSIC_ROOT.
 * Upserts the DB row and returns it. Used by the scanner, upload, and import.
 */
export async function indexFile(absPath: string) {
  const stat = await fs.stat(absPath);
  const duration = await readDuration(absPath, stat.size);
  const fileName = toRelativeKey(absPath);
  return prisma.track.upsert({
    where: { fileName },
    create: {
      fileName,
      displayName: deriveDisplayName(absPath),
      duration,
      size: Number(stat.size),
    },
    // On re-scan, refresh only file-derived facts. `displayName` is treated as
    // user-editable metadata and is intentionally NOT overwritten here.
    update: {
      duration,
      size: Number(stat.size),
    },
  });
}

/**
 * Scan the music library, upsert every audio file into the DB, and prune
 * records whose files no longer exist. Idempotent: safe to run repeatedly.
 */
export async function scanLibrary(): Promise<ScanResult> {
  const allFiles = await walk(MUSIC_ROOT);
  const audioFiles = allFiles.filter(isAllowedAudio);

  const seen = new Set<string>();
  let indexed = 0;
  let errors = 0;

  for (const absPath of audioFiles) {
    const fileName = toRelativeKey(absPath);
    seen.add(fileName);
    try {
      await indexFile(absPath);
      indexed += 1;
    } catch (err) {
      errors += 1;
      console.error(`[scan] failed to index ${fileName}:`, err);
    }
  }

  // Prune DB rows whose files were deleted from disk.
  const existing = await prisma.track.findMany({ select: { fileName: true } });
  const stale = existing
    .filter((t) => !seen.has(t.fileName))
    .map((t) => t.fileName);

  let removed = 0;
  if (stale.length > 0) {
    const res = await prisma.track.deleteMany({
      where: { fileName: { in: stale } },
    });
    removed = res.count;
  }

  return { indexed, removed, total: seen.size, errors };
}
