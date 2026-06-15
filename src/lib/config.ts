import path from "node:path";

/**
 * Absolute path to the music library that is scanned and streamed from.
 * Override with the MUSIC_DIR env var. Defaults to "/music" (the Docker mount).
 */
export const MUSIC_DIR =
  process.env.MUSIC_DIR && process.env.MUSIC_DIR.length > 0
    ? process.env.MUSIC_DIR
    : "/music";

/** Resolved, normalized root of the library. Used for path-traversal checks. */
export const MUSIC_ROOT = path.resolve(MUSIC_DIR);

/** Audio file extensions we are willing to index and stream. */
export const AUDIO_EXTENSIONS = new Set<string>([
  ".mp3",
  ".flac",
  ".m4a",
  ".mp4",
  ".aac",
  ".ogg",
  ".oga",
  ".opus",
  ".wav",
  ".weba",
  ".webm",
  ".wma",
]);

const MIME_TYPES: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".flac": "audio/flac",
  ".m4a": "audio/mp4",
  ".mp4": "audio/mp4",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".oga": "audio/ogg",
  ".opus": "audio/opus",
  ".wav": "audio/wav",
  ".weba": "audio/webm",
  ".webm": "audio/webm",
  ".wma": "audio/x-ms-wma",
};

export function getMimeType(filePath: string): string {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] ?? "application/octet-stream";
}

export function isAllowedAudio(filePath: string): boolean {
  return AUDIO_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

/** Fields a client is allowed to sort by, mapped to safe Prisma orderBy keys. */
export const SORTABLE_FIELDS = ["displayName", "duration", "size", "createdAt"] as const;
export type SortField = (typeof SORTABLE_FIELDS)[number];

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/** Maximum size for an uploaded audio file (bytes). Default 200 MB. */
export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_BYTES) || 200 * 1024 * 1024;
