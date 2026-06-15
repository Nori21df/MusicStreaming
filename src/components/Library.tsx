"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, ListMusic, AlertCircle, Plus, X } from "lucide-react";
import type { MusicListResponse, SortOrder, Track } from "@/types";
import type { SortField } from "@/lib/config";
import { usePlayerStore, selectCurrentTrack } from "@/store/player";
import { SearchSort } from "./SearchSort";
import { TrackRow } from "./TrackRow";
import { Pagination } from "./Pagination";
import { AddMusic } from "./AddMusic";

export function Library() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [sort, setSort] = useState<SortField>("createdAt");
  const [order, setOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [tracks, setTracks] = useState<Track[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const playTrack = usePlayerStore((s) => s.playTrack);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTrack = usePlayerStore(selectCurrentTrack);

  // Debounce the search input.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(t);
  }, [query]);

  // Reset to page 1 whenever the query/sort/limit changes.
  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, sort, order, limit]);

  // Fetch tracks. AbortController prevents out-of-order responses.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      q: debouncedQuery,
      sort,
      order,
      page: String(page),
      limit: String(limit),
    });

    fetch(`/api/music?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return (await res.json()) as MusicListResponse;
      })
      .then((json) => {
        setTracks(json.data);
        setTotal(json.pagination.total);
        setTotalPages(json.pagination.totalPages);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load tracks.");
        setTracks([]);
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [debouncedQuery, sort, order, page, limit, refreshKey]);

  // Called after a successful upload / import: reload the current view.
  const handleAdded = useCallback(() => {
    setSort("createdAt");
    setOrder("desc");
    setPage(1);
    setRefreshKey((k) => k + 1);
  }, []);

  const handlePlay = useCallback(
    (track: Track) => {
      if (currentTrack?.id === track.id) {
        togglePlay();
      } else {
        playTrack(track, tracks);
      }
    },
    [currentTrack?.id, togglePlay, playTrack, tracks]
  );

  const handleDelete = useCallback(async (track: Track) => {
    const ok = window.confirm(
      `Delete "${track.displayName}"?\n\nThis permanently removes the file from disk.`
    );
    if (!ok) return;
    setDeletingId(track.id);
    try {
      const res = await fetch(`/api/music/${track.id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || `Delete failed (${res.status})`);
      }
      setRefreshKey((k) => k + 1);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeletingId(null);
    }
  }, []);

  const handleRename = useCallback(async (track: Track, newName: string) => {
    // Optimistic: show the new name immediately, revert if the request fails.
    setTracks((prev) =>
      prev.map((t) => (t.id === track.id ? { ...t, displayName: newName } : t))
    );
    try {
      const res = await fetch(`/api/music/${track.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: newName }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || `Rename failed (${res.status})`);
      }
    } catch (err) {
      setTracks((prev) =>
        prev.map((t) => (t.id === track.id ? { ...t, displayName: track.displayName } : t))
      );
      window.alert(err instanceof Error ? err.message : "Rename failed.");
    }
  }, []);

  // Keep a ref to scroll the list to top on page change for nicer UX.
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 });
  }, [page]);

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Library</h2>
        <button
          type="button"
          onClick={() => setShowAdd((s) => !s)}
          aria-expanded={showAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-sm font-medium text-black transition hover:bg-brand-light"
        >
          {showAdd ? <X size={16} /> : <Plus size={16} />}
          {showAdd ? "Close" : "Add music"}
        </button>
      </div>

      {showAdd && <AddMusic onAdded={handleAdded} />}

      <SearchSort
        query={query}
        onQueryChange={setQuery}
        sort={sort}
        onSortChange={setSort}
        order={order}
        onOrderChange={setOrder}
        limit={limit}
        onLimitChange={setLimit}
      />

      {/* Column headers (desktop) */}
      <div className="hidden grid-cols-[2rem_1fr_8rem_6rem_6rem] gap-3 border-b border-neutral-200 px-3 pb-2 text-xs font-medium uppercase tracking-wide text-neutral-400 dark:border-neutral-800 sm:grid">
        <span>#</span>
        <span>Title</span>
        <span className="text-right">Duration</span>
        <span className="text-right">Size</span>
        <span className="text-right">Added</span>
      </div>

      <div ref={listRef} className="min-h-[12rem]">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-neutral-500">
            <Loader2 className="animate-spin" size={20} />
            <span>Loading…</span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center text-red-500">
            <AlertCircle size={28} />
            <p className="font-medium">{error}</p>
            <p className="text-sm text-neutral-500">
              Is the database running and the library indexed?
            </p>
          </div>
        ) : tracks.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center text-neutral-500">
            <ListMusic size={28} />
            <p className="font-medium">No tracks found</p>
            <p className="text-sm">
              {debouncedQuery
                ? "Try a different search."
                : "Add audio files to your music folder and run a scan."}
            </p>
          </div>
        ) : (
          <ul className="space-y-0.5">
            {tracks.map((track, i) => (
              <li key={track.id}>
                <TrackRow
                  track={track}
                  index={(page - 1) * limit + i}
                  isCurrent={currentTrack?.id === track.id}
                  isPlaying={isPlaying}
                  deleting={deletingId === track.id}
                  onPlay={() => handlePlay(track)}
                  onDelete={() => handleDelete(track)}
                  onRename={(newName) => handleRename(track, newName)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {!loading && !error && (
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          onPageChange={setPage}
        />
      )}
    </section>
  );
}
