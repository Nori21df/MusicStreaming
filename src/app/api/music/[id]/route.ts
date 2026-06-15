import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { MUSIC_ROOT } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/music/:id — fetch a single track's metadata. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const track = await prisma.track.findUnique({ where: { id } });
    if (!track) {
      return NextResponse.json({ error: "Track not found." }, { status: 404 });
    }
    return NextResponse.json(track);
  } catch (err) {
    console.error(`[GET /api/music/${id}] error:`, err);
    return NextResponse.json({ error: "Failed to load track." }, { status: 500 });
  }
}

/** PATCH /api/music/:id — rename a track (updates displayName only). */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON body." }, { status: 400 });
  }

  const raw = (body as { displayName?: unknown })?.displayName;
  const displayName = typeof raw === "string" ? raw.trim() : "";
  if (displayName.length === 0) {
    return NextResponse.json({ error: "displayName is required." }, { status: 400 });
  }
  if (displayName.length > 200) {
    return NextResponse.json({ error: "displayName is too long (max 200)." }, { status: 400 });
  }

  try {
    const track = await prisma.track.update({
      where: { id },
      data: { displayName },
    });
    return NextResponse.json(track);
  } catch (err) {
    // Prisma throws P2025 when the record to update doesn't exist.
    if (typeof err === "object" && err && (err as { code?: string }).code === "P2025") {
      return NextResponse.json({ error: "Track not found." }, { status: 404 });
    }
    console.error(`[PATCH /api/music/${id}] error:`, err);
    return NextResponse.json({ error: "Failed to rename track." }, { status: 500 });
  }
}

/**
 * DELETE /api/music/:id — remove a track's DB row AND its file on disk.
 * Deleting the file (not just the row) ensures a later scan won't re-add it.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const track = await prisma.track.findUnique({ where: { id } });
    if (!track) {
      return NextResponse.json({ error: "Track not found." }, { status: 404 });
    }

    // Resolve the file and confirm it stays inside MUSIC_ROOT before removing it.
    const target = path.resolve(MUSIC_ROOT, track.fileName);
    if (target === MUSIC_ROOT || target.startsWith(MUSIC_ROOT + path.sep)) {
      await fs.rm(target, { force: true }).catch((e) => {
        console.error(`[DELETE /api/music/${id}] file removal failed:`, e);
      });
    }

    await prisma.track.delete({ where: { id } });
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error(`[DELETE /api/music/${id}] error:`, err);
    return NextResponse.json({ error: "Failed to delete track." }, { status: 500 });
  }
}
