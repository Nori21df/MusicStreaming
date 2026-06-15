"use client";

import { memo, useState } from "react";
import { Pause, Play, Volume2, Trash2, Loader2, Pencil, Check, X } from "lucide-react";
import type { Track } from "@/types";
import { formatBytes, formatDate, formatDuration } from "@/lib/format";

interface Props {
  track: Track;
  index: number;
  isCurrent: boolean;
  isPlaying: boolean;
  deleting: boolean;
  onPlay: () => void;
  onDelete: () => void;
  onRename: (newName: string) => void;
}

function TrackRowImpl({
  track,
  index,
  isCurrent,
  isPlaying,
  deleting,
  onPlay,
  onDelete,
  onRename,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(track.displayName);

  function startEdit() {
    setValue(track.displayName);
    setEditing(true);
  }

  function commit() {
    const next = value.trim();
    if (next.length > 0 && next !== track.displayName) onRename(next);
    setEditing(false);
  }

  function cancel() {
    setValue(track.displayName);
    setEditing(false);
  }

  if (editing) {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-neutral-100 px-3 py-2 dark:bg-neutral-800/70">
        <input
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            else if (e.key === "Escape") cancel();
          }}
          maxLength={200}
          aria-label="Track name"
          className="min-w-0 flex-1 rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand dark:border-neutral-600 dark:bg-neutral-900"
        />
        <button
          type="button"
          onClick={commit}
          aria-label="Save name"
          title="Save"
          className="flex h-8 w-8 items-center justify-center rounded-full text-brand transition hover:bg-brand/10"
        >
          <Check size={16} />
        </button>
        <button
          type="button"
          onClick={cancel}
          aria-label="Cancel"
          title="Cancel"
          className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition hover:bg-neutral-200 dark:hover:bg-neutral-700"
        >
          <X size={16} />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`group relative flex items-center rounded-lg transition ${
        isCurrent ? "bg-brand/10" : "hover:bg-neutral-100 dark:hover:bg-neutral-800/70"
      }`}
    >
      {/* Play / select (full-width; padded right to leave room for actions) */}
      <button
        type="button"
        onClick={onPlay}
        aria-current={isCurrent}
        className={`grid w-full grid-cols-[2rem_1fr_auto] items-center gap-3 rounded-lg px-3 py-2 pr-20 text-left sm:grid-cols-[2rem_1fr_8rem_6rem_6rem] ${
          isCurrent ? "text-brand" : ""
        }`}
      >
        {/* Index / play indicator */}
        <span className="flex h-5 w-8 items-center justify-center text-sm text-neutral-500">
          {isCurrent && isPlaying ? (
            <Volume2 size={16} className="text-brand" />
          ) : (
            <>
              <span className="group-hover:hidden">{index + 1}</span>
              <span className="hidden group-hover:inline">
                {isCurrent && !isPlaying ? <Pause size={16} /> : <Play size={16} />}
              </span>
            </>
          )}
        </span>

        {/* Name */}
        <span className="min-w-0">
          <span className={`block truncate font-medium ${isCurrent ? "text-brand" : ""}`}>
            {track.displayName}
          </span>
          <span className="block truncate text-xs text-neutral-500 sm:hidden">
            {formatDuration(track.duration)} · {formatBytes(track.size)}
          </span>
        </span>

        {/* Duration (desktop) */}
        <span className="hidden text-right text-sm tabular-nums text-neutral-500 sm:block">
          {formatDuration(track.duration)}
        </span>

        {/* Size (desktop) */}
        <span className="hidden text-right text-sm tabular-nums text-neutral-500 sm:block">
          {formatBytes(track.size)}
        </span>

        {/* Date added (desktop) */}
        <span className="hidden text-right text-sm text-neutral-500 sm:block">
          {formatDate(track.createdAt)}
        </span>
      </button>

      {/* Actions: rename + delete */}
      <div className="invisible absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1 group-hover:visible group-focus-within:visible max-sm:visible">
        <button
          type="button"
          onClick={startEdit}
          aria-label={`Rename ${track.displayName}`}
          title="Rename"
          className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-200 hover:text-neutral-700 dark:hover:bg-neutral-700 dark:hover:text-neutral-200"
        >
          <Pencil size={15} />
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={deleting}
          aria-label={`Delete ${track.displayName}`}
          title="Delete"
          className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 transition hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50"
        >
          {deleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
        </button>
      </div>
    </div>
  );
}

export const TrackRow = memo(TrackRowImpl);
