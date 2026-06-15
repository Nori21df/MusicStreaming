export interface Track {
  id: string;
  displayName: string;
  fileName: string;
  /** Duration in seconds. */
  duration: number;
  /** File size in bytes. */
  size: number;
  /** ISO 8601 timestamp. */
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface MusicListResponse {
  data: Track[];
  pagination: PaginationMeta;
}

export type SortOrder = "asc" | "desc";
export type RepeatMode = "off" | "all" | "one";

/** Real-time audio enhancement presets (applied via the Web Audio API). */
export type EnhancePreset = "off" | "bass" | "vocal" | "loud";
