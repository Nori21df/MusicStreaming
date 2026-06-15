import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  SORTABLE_FIELDS,
  SortField,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
} from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseIntParam(value: string | null, fallback: number): number {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * GET /api/music
 * Query params:
 *   q       — case-insensitive search over displayName
 *   sort    — one of displayName | duration | size | createdAt (default createdAt)
 *   order   — asc | desc (default desc)
 *   page    — 1-based page number (default 1)
 *   limit   — page size, 1..100 (default 20)
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const q = (searchParams.get("q") ?? "").trim();

  const sortParam = searchParams.get("sort") ?? "createdAt";
  const sort: SortField = SORTABLE_FIELDS.includes(sortParam as SortField)
    ? (sortParam as SortField)
    : "createdAt";

  const order = (searchParams.get("order") ?? "desc").toLowerCase() === "asc" ? "asc" : "desc";

  const page = Math.max(1, parseIntParam(searchParams.get("page"), 1));
  const limit = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, parseIntParam(searchParams.get("limit"), DEFAULT_PAGE_SIZE))
  );

  // NOTE (dev/SQLite): Prisma's `mode: "insensitive"` is Postgres-only and is
  // omitted here. SQLite's LIKE (used by `contains`) is already case-insensitive
  // for ASCII, so search stays case-insensitive in dev.
  const where: Prisma.TrackWhereInput = q
    ? { displayName: { contains: q } }
    : {};

  try {
    const [data, total] = await Promise.all([
      prisma.track.findMany({
        where,
        orderBy: { [sort]: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.track.count({ where }),
    ]);

    return NextResponse.json({
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error("[GET /api/music] error:", err);
    return NextResponse.json({ error: "Failed to load tracks." }, { status: 500 });
  }
}
