import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { EnhancePreset, RepeatMode, Track } from "@/types";

/** Fisher–Yates shuffle of `arr` that always keeps `first` at index 0. */
function shuffleKeepingFirst(arr: number[], first: number): number[] {
  const rest = arr.filter((v) => v !== first);
  for (let i = rest.length - 1; i > 0; i--) {
    // Math.random is fine here: shuffle order is non-security-sensitive.
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [first, ...rest];
}

interface PlayerState {
  /** Tracks in their original (display) order. */
  queue: Track[];
  /** Indices into `queue`, in playback order (shuffled or natural). */
  playOrder: number[];
  /** Index into `playOrder` of the current track. */
  position: number;

  isPlaying: boolean;
  volume: number; // 0..1
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;

  progress: number; // current playback time in seconds
  duration: number; // current track duration in seconds

  enhancePreset: EnhancePreset; // real-time audio enhancement

  // --- actions ---
  playTrack: (track: Track, queue: Track[]) => void;
  togglePlay: () => void;
  setPlaying: (playing: boolean) => void;
  next: (auto?: boolean) => void;
  prev: () => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setProgress: (seconds: number) => void;
  setDuration: (seconds: number) => void;
  setEnhancePreset: (preset: EnhancePreset) => void;
}

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => ({
      queue: [],
      playOrder: [],
      position: 0,
      isPlaying: false,
      volume: 0.8,
      muted: false,
      shuffle: false,
      repeat: "off",
      progress: 0,
      duration: 0,
      enhancePreset: "off",

      playTrack: (track, tracks) => {
        const startIndex = Math.max(
          0,
          tracks.findIndex((t) => t.id === track.id)
        );
        const natural = tracks.map((_, i) => i);
        const { shuffle } = get();
        const playOrder = shuffle ? shuffleKeepingFirst(natural, startIndex) : natural;
        const position = shuffle ? 0 : startIndex;
        set({
          queue: tracks,
          playOrder,
          position,
          isPlaying: true,
          progress: 0,
          duration: 0,
        });
      },

      togglePlay: () => {
        if (get().queue.length === 0) return;
        set((s) => ({ isPlaying: !s.isPlaying }));
      },

      setPlaying: (playing) => set({ isPlaying: playing }),

      next: (auto = false) => {
        const { playOrder, position, repeat } = get();
        if (playOrder.length === 0) return;

        if (position < playOrder.length - 1) {
          set({ position: position + 1, isPlaying: true, progress: 0 });
        } else if (repeat === "all") {
          set({ position: 0, isPlaying: true, progress: 0 });
        } else if (auto) {
          // End of queue reached during auto-advance: stop.
          set({ isPlaying: false, progress: 0 });
        } else {
          // Manual "next" on the last track: restart it.
          set({ progress: 0 });
        }
      },

      prev: () => {
        const { playOrder, position, repeat } = get();
        if (playOrder.length === 0) return;

        if (position > 0) {
          set({ position: position - 1, isPlaying: true, progress: 0 });
        } else if (repeat === "all") {
          set({ position: playOrder.length - 1, isPlaying: true, progress: 0 });
        } else {
          set({ progress: 0 });
        }
      },

      setVolume: (volume) => {
        const v = Math.min(1, Math.max(0, volume));
        set({ volume: v, muted: v === 0 ? get().muted : false });
      },

      toggleMute: () => set((s) => ({ muted: !s.muted })),

      toggleShuffle: () => {
        const { shuffle, queue, playOrder, position } = get();
        if (queue.length === 0) {
          set({ shuffle: !shuffle });
          return;
        }
        const currentQueueIndex = playOrder[position];
        if (!shuffle) {
          const natural = queue.map((_, i) => i);
          set({
            shuffle: true,
            playOrder: shuffleKeepingFirst(natural, currentQueueIndex),
            position: 0,
          });
        } else {
          set({
            shuffle: false,
            playOrder: queue.map((_, i) => i),
            position: currentQueueIndex,
          });
        }
      },

      cycleRepeat: () => {
        const order: RepeatMode[] = ["off", "all", "one"];
        set((s) => ({ repeat: order[(order.indexOf(s.repeat) + 1) % order.length] }));
      },

      setProgress: (seconds) => set({ progress: seconds }),
      setDuration: (seconds) => set({ duration: seconds }),
      setEnhancePreset: (preset) => set({ enhancePreset: preset }),
    }),
    {
      name: "player-settings",
      // Guard against SSR where `localStorage` does not exist.
      storage: createJSONStorage(() =>
        typeof window !== "undefined"
          ? window.localStorage
          : (undefined as unknown as Storage)
      ),
      // Only persist user preferences, never the volatile queue/playback state.
      partialize: (s) => ({
        volume: s.volume,
        muted: s.muted,
        shuffle: s.shuffle,
        repeat: s.repeat,
        enhancePreset: s.enhancePreset,
      }),
    }
  )
);

/** Selector: the currently active track (or null). */
export function selectCurrentTrack(s: PlayerState): Track | null {
  const queueIndex = s.playOrder[s.position];
  return queueIndex === undefined ? null : s.queue[queueIndex] ?? null;
}
