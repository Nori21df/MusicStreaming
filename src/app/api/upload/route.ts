import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { isAllowedAudio, MAX_UPLOAD_BYTES } from "@/lib/config";
import { indexFile, reservePath, sanitizeBaseName } from "@/lib/scanner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * POST /api/upload  (multipart/form-data)
 * Field `file` (repeatable) — one or more audio files. Saves each into the
 * music library, indexes it, and returns the created tracks.
 */
export async function POST(request: NextRequest) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data." }, { status: 400 });
  }

  const files = form.getAll("file").filter((f): f is File => f instanceof File);
  if (files.length === 0) {
    return NextResponse.json({ error: "No file provided (field 'file')." }, { status: 400 });
  }

  const created = [];
  const errors: { name: string; error: string }[] = [];

  for (const file of files) {
    const ext = path.extname(file.name).toLowerCase();
    // isAllowedAudio inspects the extension; prefix a dummy name so a bare ext works.
    if (!ext || !isAllowedAudio(`x${ext}`)) {
      errors.push({ name: file.name, error: "Unsupported file type." });
      continue;
    }
    if (file.size <= 0) {
      errors.push({ name: file.name, error: "Empty file." });
      continue;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      errors.push({ name: file.name, error: "File too large." });
      continue;
    }

    let dest: string | null = null;
    try {
      const stem = sanitizeBaseName(file.name);
      dest = await reservePath(stem, ext);
      const buffer = Buffer.from(await file.arrayBuffer());
      await fs.writeFile(dest, buffer);
      const track = await indexFile(dest);
      created.push(track);
    } catch (err) {
      // Roll back a partially-written file so we don't leave orphans on disk.
      if (dest) await fs.rm(dest, { force: true }).catch(() => undefined);
      console.error(`[upload] failed for ${file.name}:`, err);
      errors.push({ name: file.name, error: "Failed to save file." });
    }
  }

  const status = created.length > 0 ? 201 : 400;
  return NextResponse.json({ created, errors }, { status });
}
