export interface RangeSpec {
  start: number;
  end: number;
}

/**
 * Parse a single-range HTTP `Range` header against a known resource `size`.
 *
 * Returns:
 *  - `null`       when no Range header is present (serve the full resource)
 *  - `undefined`  when the range is malformed or unsatisfiable (respond 416)
 *  - `RangeSpec`  with inclusive `start`/`end` byte offsets otherwise
 *
 * Supports normal (`bytes=0-1023`), open-ended (`bytes=1024-`), and suffix
 * (`bytes=-500`, last 500 bytes) ranges. Multi-range requests are rejected.
 */
export function parseRange(
  header: string | null | undefined,
  size: number
): RangeSpec | null | undefined {
  if (!header) return null;

  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return undefined;

  const [, startStr, endStr] = match;
  let start: number;
  let end: number;

  if (startStr === "" && endStr === "") return undefined;

  if (startStr === "") {
    // Suffix range: the last N bytes.
    const suffix = Number.parseInt(endStr, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return undefined;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number.parseInt(startStr, 10);
    end = endStr === "" ? size - 1 : Number.parseInt(endStr, 10);
  }

  if (!Number.isFinite(start) || !Number.isFinite(end)) return undefined;

  // RFC 7233: clamp an end position at/over EOF to the last byte rather than
  // rejecting the (otherwise satisfiable) range.
  if (end >= size) end = size - 1;

  // Unsatisfiable: start beyond EOF, negative, or inverted after clamping.
  if (start < 0 || start >= size || start > end) return undefined;

  return { start, end };
}
