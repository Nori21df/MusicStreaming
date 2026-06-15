import { NextRequest } from "next/server";
import { createReadStream } from "node:fs";
import { promises as fs } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { MUSIC_ROOT, getMimeType, isAllowedAudio } from "@/lib/config";
import { parseRange } from "@/lib/range";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function nodeToWeb(stream: Readable): ReadableStream<Uint8Array> {
  return Readable.toWeb(stream) as unknown as ReadableStream<Uint8Array>;
}

/**
 * GET /music/:fileName  (catch-all to support nested folders)
 * Streams an indexed audio file with HTTP range support.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;

  // Reconstruct the POSIX-style relative key used in the DB / on disk.
  const relativeKey = segments.map((s) => decodeURIComponent(s)).join("/");

  // 1) Resolve and confine the path to the music root (block traversal).
  const target = path.resolve(MUSIC_ROOT, relativeKey);
  if (target !== MUSIC_ROOT && !target.startsWith(MUSIC_ROOT + path.sep)) {
    return new Response("Forbidden", { status: 403 });
  }

  // 2) Only audio extensions may be served.
  if (!isAllowedAudio(target)) {
    return new Response("Forbidden", { status: 403 });
  }

  // 3) Only files that have actually been indexed are streamable.
  const track = await prisma.track.findUnique({
    where: { fileName: relativeKey },
    select: { id: true },
  });
  if (!track) {
    return new Response("Not Found", { status: 404 });
  }

  // 4) Stat the file on disk.
  let size: number;
  try {
    const stat = await fs.stat(target);
    if (!stat.isFile()) return new Response("Not Found", { status: 404 });
    size = stat.size;
  } catch {
    return new Response("Not Found", { status: 404 });
  }

  const mime = getMimeType(target);
  const range = parseRange(request.headers.get("range"), size);

  // Unsatisfiable range.
  if (range === undefined) {
    return new Response("Range Not Satisfiable", {
      status: 416,
      headers: { "Content-Range": `bytes */${size}`, "Accept-Ranges": "bytes" },
    });
  }

  const commonHeaders: Record<string, string> = {
    "Content-Type": mime,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=3600",
  };

  // HEAD-less GET without a Range header -> full file.
  if (range === null) {
    const stream = createReadStream(target);
    return new Response(nodeToWeb(stream), {
      status: 200,
      headers: { ...commonHeaders, "Content-Length": String(size) },
    });
  }

  // Partial content.
  const { start, end } = range;
  const chunkSize = end - start + 1;
  const stream = createReadStream(target, { start, end });
  return new Response(nodeToWeb(stream), {
    status: 206,
    headers: {
      ...commonHeaders,
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(chunkSize),
    },
  });
}
