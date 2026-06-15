"use client";

import { useEffect, useRef, useState } from "react";
import {
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Music2,
  Sparkles,
} from "lucide-react";
import { usePlayerStore, selectCurrentTrack } from "@/store/player";
import { useAudioEnhancer } from "@/hooks/useAudioEnhancer";
import { formatDuration, trackStreamUrl } from "@/lib/format";
import type { EnhancePreset } from "@/types";

const ENHANCE_OPTIONS: { value: EnhancePreset; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "bass", label: "Bass Boost" },
  { value: "vocal", label: "Vocal Clarity" },
  { value: "loud", label: "Loudness" },
];

export function Player() {
  const audioRef = useRef<HTMLAudioElement>(null);

  const current = usePlayerStore(selectCurrentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeat = usePlayerStore((s) => s.repeat);
  const progress = usePlayerStore((s) => s.progress);
  const duration = usePlayerStore((s) => s.duration);

  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const prev = usePlayerStore((s) => s.prev);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const setProgress = usePlayerStore((s) => s.setProgress);
  const setDuration = usePlayerStore((s) => s.setDuration);
  const setPlaying = usePlayerStore((s) => s.setPlaying);
  const enhancePreset = usePlayerStore((s) => s.enhancePreset);
  const setEnhancePreset = usePlayerStore((s) => s.setEnhancePreset);

  const [enhanceOpen, setEnhanceOpen] = useState(false);
  const { activate: activateEnhancer } = useAudioEnhancer(audioRef, enhancePreset);

  // Load a new source when the track changes.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !current) return;
    audio.src = trackStreamUrl(current.fileName);
    audio.load();
    setProgress(0);
    if (usePlayerStore.getState().isPlaying) {
      activateEnhancer();
      audio.play().catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  // Reflect play/pause state onto the element.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !current) return;
    if (isPlaying) {
      activateEnhancer();
      audio.play().catch(() => undefined);
    } else {
      audio.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, current?.id]);

  // Apply volume / mute.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = muted;
  }, [volume, muted]);

  // Keyboard: space toggles play when not typing in an input.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay]);

  function handleEnded() {
    const audio = audioRef.current;
    if (repeat === "one" && audio) {
      audio.currentTime = 0;
      audio.play().catch(() => undefined);
      return;
    }
    next(true);
  }

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const audio = audioRef.current;
    const value = Number(e.target.value);
    if (audio) audio.currentTime = value;
    setProgress(value);
  }

  function handlePrev() {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setProgress(0);
    } else {
      prev();
    }
  }

  const sliderMax = duration > 0 ? duration : Math.max(progress, 1);
  const RepeatIcon = repeat === "one" ? Repeat1 : Repeat;
  const isVolumeOff = muted || volume === 0;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/95">
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onEnded={handleEnded}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />

      <div className="mx-auto grid w-full max-w-5xl grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 sm:grid-cols-3 sm:px-6 lg:px-8">
        {/* Track info */}
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-neutral-200 text-neutral-500 dark:bg-neutral-800">
            <Music2 size={20} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">
              {current ? current.displayName : "Nothing playing"}
            </p>
            <p className="truncate text-xs text-neutral-500">
              {current ? "Local library" : "Pick a track to start"}
            </p>
          </div>
        </div>

        {/* Controls + seek */}
        <div className="col-start-1 row-start-2 flex flex-col items-center gap-1 sm:col-start-2 sm:row-start-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-pressed={shuffle}
              aria-label="Shuffle"
              title="Shuffle"
              className={`rounded-full p-2 transition hover:bg-neutral-200 dark:hover:bg-neutral-800 ${
                shuffle ? "text-brand" : "text-neutral-500"
              }`}
            >
              <Shuffle size={18} />
            </button>

            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous"
              disabled={!current}
              className="rounded-full p-2 text-neutral-700 transition hover:bg-neutral-200 disabled:opacity-40 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <SkipBack size={20} />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause" : "Play"}
              disabled={!current}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-black transition hover:bg-brand-light disabled:opacity-40"
            >
              {isPlaying ? <Pause size={22} /> : <Play size={22} className="translate-x-0.5" />}
            </button>

            <button
              type="button"
              onClick={() => next(false)}
              aria-label="Next"
              disabled={!current}
              className="rounded-full p-2 text-neutral-700 transition hover:bg-neutral-200 disabled:opacity-40 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <SkipForward size={20} />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-pressed={repeat !== "off"}
              aria-label={`Repeat: ${repeat}`}
              title={`Repeat: ${repeat}`}
              className={`rounded-full p-2 transition hover:bg-neutral-200 dark:hover:bg-neutral-800 ${
                repeat !== "off" ? "text-brand" : "text-neutral-500"
              }`}
            >
              <RepeatIcon size={18} />
            </button>
          </div>

          <div className="flex w-full max-w-md items-center gap-2">
            <span className="w-10 text-right text-[11px] tabular-nums text-neutral-500">
              {formatDuration(progress)}
            </span>
            <input
              type="range"
              min={0}
              max={sliderMax}
              step={0.1}
              value={Math.min(progress, sliderMax)}
              onChange={handleSeek}
              disabled={!current}
              aria-label="Seek"
              className="flex-1 bg-neutral-300 dark:bg-neutral-700"
              style={{
                backgroundImage: `linear-gradient(to right, #1db954 ${
                  (Math.min(progress, sliderMax) / sliderMax) * 100
                }%, transparent 0%)`,
              }}
            />
            <span className="w-10 text-[11px] tabular-nums text-neutral-500">
              {formatDuration(duration)}
            </span>
          </div>
        </div>

        {/* Volume + enhance */}
        <div className="col-start-2 row-start-1 flex items-center justify-end gap-2 sm:col-start-3">
          {/* Audio enhancement */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                activateEnhancer();
                setEnhanceOpen((o) => !o);
              }}
              aria-label="Audio enhancement"
              aria-expanded={enhanceOpen}
              title={`Enhance: ${ENHANCE_OPTIONS.find((o) => o.value === enhancePreset)?.label}`}
              className={`rounded-full p-2 transition hover:bg-neutral-200 dark:hover:bg-neutral-800 ${
                enhancePreset !== "off" ? "text-brand" : "text-neutral-500"
              }`}
            >
              <Sparkles size={18} />
            </button>
            {enhanceOpen && (
              <>
                {/* Click-away backdrop */}
                <button
                  type="button"
                  aria-hidden
                  tabIndex={-1}
                  onClick={() => setEnhanceOpen(false)}
                  className="fixed inset-0 z-40 cursor-default"
                />
                <div className="absolute bottom-12 right-0 z-50 w-44 animate-fade-in rounded-xl border border-neutral-200 bg-white p-1.5 shadow-xl dark:border-neutral-700 dark:bg-neutral-900">
                  <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
                    Audio enhance
                  </p>
                  {ENHANCE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        activateEnhancer();
                        setEnhancePreset(opt.value);
                        setEnhanceOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-sm transition hover:bg-neutral-100 dark:hover:bg-neutral-800 ${
                        enhancePreset === opt.value ? "text-brand" : ""
                      }`}
                    >
                      {opt.label}
                      {enhancePreset === opt.value && <span className="text-brand">●</span>}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={isVolumeOff ? "Unmute" : "Mute"}
            className="rounded-full p-2 text-neutral-500 transition hover:bg-neutral-200 dark:hover:bg-neutral-800"
          >
            {isVolumeOff ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={isVolumeOff ? 0 : volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Volume"
            className="hidden w-24 bg-neutral-300 dark:bg-neutral-700 sm:block"
            style={{
              backgroundImage: `linear-gradient(to right, #1db954 ${
                (isVolumeOff ? 0 : volume) * 100
              }%, transparent 0%)`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
