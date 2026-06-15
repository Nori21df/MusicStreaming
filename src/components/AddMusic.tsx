"use client";

import { useRef, useState } from "react";
import { Loader2, Upload, Youtube, CheckCircle2, AlertCircle } from "lucide-react";

type Status = { type: "ok" | "err"; text: string } | null;

export function AddMusic({ onAdded }: { onAdded: () => void }) {
  const [uploading, setUploading] = useState(false);
  const [ytLoading, setYtLoading] = useState(false);
  const [ytUrl, setYtUrl] = useState("");
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(fileList: FileList | null) {
    const files = fileList ? Array.from(fileList) : [];
    if (files.length === 0) return;
    setUploading(true);
    setStatus(null);
    try {
      const fd = new FormData();
      for (const f of files) fd.append("file", f);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      const okCount: number = json.created?.length ?? 0;
      const errCount: number = json.errors?.length ?? 0;
      if (!res.ok && okCount === 0) {
        throw new Error(json.error || json.errors?.[0]?.error || "Upload failed.");
      }
      setStatus({
        type: errCount > 0 && okCount === 0 ? "err" : "ok",
        text: `Added ${okCount} track${okCount === 1 ? "" : "s"}${
          errCount > 0 ? ` · ${errCount} skipped` : ""
        }.`,
      });
      if (okCount > 0) onAdded();
    } catch (err) {
      setStatus({ type: "err", text: err instanceof Error ? err.message : "Upload failed." });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleYouTube() {
    const url = ytUrl.trim();
    if (!url || ytLoading) return;
    setYtLoading(true);
    setStatus(null);
    try {
      const res = await fetch("/api/youtube", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Import failed.");
      setStatus({ type: "ok", text: `Imported "${json.track.displayName}".` });
      setYtUrl("");
      onAdded();
    } catch (err) {
      setStatus({ type: "err", text: err instanceof Error ? err.message : "Import failed." });
    } finally {
      setYtLoading(false);
    }
  }

  return (
    <div className="animate-fade-in space-y-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900/50">
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Upload */}
        <div>
          <p className="mb-2 text-sm font-medium">Upload audio files</p>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
            }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed px-4 py-6 text-center text-sm transition ${
              dragging
                ? "border-brand bg-brand/10"
                : "border-neutral-300 hover:border-brand dark:border-neutral-700"
            }`}
          >
            {uploading ? (
              <Loader2 className="animate-spin text-brand" size={22} />
            ) : (
              <Upload className="text-neutral-400" size={22} />
            )}
            <span className="font-medium">
              {uploading ? "Uploading…" : "Drop files or click to browse"}
            </span>
            <span className="text-xs text-neutral-500">mp3, flac, m4a, ogg, wav…</span>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="audio/*,.mp3,.flac,.m4a,.aac,.ogg,.opus,.wav,.wma"
            multiple
            hidden
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>

        {/* YouTube */}
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
            <Youtube size={16} className="text-red-500" /> Import from YouTube
          </p>
          <div className="flex gap-2">
            <input
              type="url"
              inputMode="url"
              value={ytUrl}
              onChange={(e) => setYtUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleYouTube();
              }}
              placeholder="https://www.youtube.com/watch?v=…"
              className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand dark:border-neutral-700 dark:bg-neutral-900"
            />
            <button
              type="button"
              onClick={handleYouTube}
              disabled={ytLoading || ytUrl.trim().length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-sm font-medium text-black transition hover:bg-brand-light disabled:opacity-40"
            >
              {ytLoading ? <Loader2 className="animate-spin" size={16} /> : <Youtube size={16} />}
              Import
            </button>
          </div>
          <p className="mt-2 text-xs text-neutral-500">
            Downloads the audio track. Respect copyright &amp; YouTube&rsquo;s Terms — import only
            what you&rsquo;re allowed to.
          </p>
        </div>
      </div>

      {status && (
        <p
          className={`flex items-center gap-1.5 text-sm ${
            status.type === "ok" ? "text-brand" : "text-red-500"
          }`}
        >
          {status.type === "ok" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          {status.text}
        </p>
      )}
    </div>
  );
}
