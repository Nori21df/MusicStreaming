import { NextRequest, NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { existsSync, promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { isAllowedAudio } from "@/lib/config";
import { indexFile, reservePath, sanitizeBaseName } from "@/lib/scanner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Downloading + extracting audio can take a while for long videos.
export const maxDuration = 300;

const YT_URL_RE =
  /^https?:\/\/(www\.|m\.|music\.)?(youtube\.com\/(watch\?|shorts\/|live\/|embed\/)|youtu\.be\/)/i;

/** Locate the yt-dlp binary: YTDLP_PATH env, bundled ./bin, then PATH. */
function resolveYtDlp(): string {
  const exe = process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp";
  const candidates = [
    process.env.YTDLP_PATH,
    path.join(process.cwd(), "bin", exe),
  ].filter((c): c is string => Boolean(c));
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return exe; // fall back to PATH
}

function runYtDlp(bin: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      bin,
      args,
      {
        maxBuffer: 32 * 1024 * 1024,
        timeout: 280_000,
        windowsHide: true,
        // Force UTF-8 so stderr/messages decode correctly across locales.
        env: { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" },
      },
      (err, stdout, stderr) => {
        if (err) {
          (err as NodeJS.ErrnoException & { stderr?: string }).stderr = stderr;
          reject(err);
        } else {
          resolve(stdout);
        }
      }
    );
  });
}

/**
 * POST /api/youtube  { "url": "https://www.youtube.com/watch?v=..." }
 * Uses yt-dlp (+ ffmpeg) to download the best audio and extract an MP3, then
 * stores it in the library and indexes it.
 *
 * Requires the yt-dlp binary (run `npm run setup:ytdlp`) and ffmpeg on PATH.
 * Respect copyright and YouTube's Terms of Service.
 */
export async function POST(request: NextRequest) {
  let url: unknown;
  try {
    ({ url } = await request.json());
  } catch {
    return NextResponse.json({ error: "Expected JSON body { url }." }, { status: 400 });
  }

  if (typeof url !== "string" || !YT_URL_RE.test(url.trim())) {
    return NextResponse.json({ error: "Invalid YouTube URL." }, { status: 400 });
  }
  const videoUrl = url.trim();
  const bin = resolveYtDlp();

  // Download into an isolated temp dir, then move the result into the library.
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "yt-"));
  try {
    const args = [
      "--no-playlist",
      "--no-progress",
      "--no-warnings",
      "-x",
      "--audio-format",
      "mp3",
      "--audio-quality",
      "0",
      "-o",
      path.join(tmpDir, "%(title)s.%(ext)s"),
      videoUrl,
    ];

    try {
      await runYtDlp(bin, args);
    } catch (err) {
      const e = err as NodeJS.ErrnoException & { stderr?: string };
      if (e.code === "ENOENT") {
        return NextResponse.json(
          { error: "yt-dlp is not installed. Run `npm run setup:ytdlp` (and ensure ffmpeg is on PATH)." },
          { status: 503 }
        );
      }
      const detail =
        (e.stderr || e.message || "")
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l && !l.startsWith("WARNING"))
          .pop() || "Download failed.";
      console.error("[youtube] yt-dlp failed:", e.stderr || e.message);
      return NextResponse.json({ error: detail.slice(0, 300) }, { status: 502 });
    }

    // Read the produced file straight from the temp dir. This avoids relying on
    // yt-dlp's printed path, which gets mangled for non-ASCII titles on Windows.
    const entries = await fs.readdir(tmpDir);
    const audioFile =
      entries.find((f) => f.toLowerCase().endsWith(".mp3")) ??
      entries.find((f) => isAllowedAudio(f)) ??
      entries[0];
    if (!audioFile) {
      return NextResponse.json({ error: "Download produced no file." }, { status: 502 });
    }
    const produced = path.join(tmpDir, audioFile);

    // Move into the library under a clean, collision-safe name.
    const ext = path.extname(produced) || ".mp3";
    const stem = sanitizeBaseName(path.basename(produced, ext));
    const dest = await reservePath(stem, ext);
    try {
      await fs.rename(produced, dest);
    } catch {
      await fs.copyFile(produced, dest);
      await fs.rm(produced, { force: true });
    }

    const track = await indexFile(dest);
    return NextResponse.json({ track }, { status: 201 });
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
