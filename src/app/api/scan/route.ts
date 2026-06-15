import { NextRequest, NextResponse } from "next/server";
import { scanLibrary } from "@/lib/scanner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Scanning a large library can take a while.
export const maxDuration = 300;

// Serialize concurrent scan requests so we never run two scans at once.
let inFlight: Promise<Awaited<ReturnType<typeof scanLibrary>>> | null = null;

/**
 * POST /api/scan — re-index the music library.
 * If SCAN_SECRET is set, requires `Authorization: Bearer <SCAN_SECRET>`.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.SCAN_SECRET;
  if (secret && secret.length > 0) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
  }

  try {
    if (!inFlight) {
      inFlight = scanLibrary().finally(() => {
        inFlight = null;
      });
    }
    const result = await inFlight;
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[POST /api/scan] error:", err);
    return NextResponse.json({ error: "Scan failed." }, { status: 500 });
  }
}
