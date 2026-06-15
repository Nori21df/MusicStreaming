"use client";

import { useCallback, useEffect, useRef } from "react";
import type { EnhancePreset } from "@/types";

interface Graph {
  ctx: AudioContext;
  source: MediaElementAudioSourceNode;
  bass: BiquadFilterNode;
  treble: BiquadFilterNode;
  comp: DynamicsCompressorNode;
  makeup: GainNode;
}

// A MediaElementSource can be created only once per element; cache the whole
// graph per element so React StrictMode remounts (dev) don't double-connect.
const graphCache = new WeakMap<HTMLMediaElement, Graph>();

interface PresetParams {
  bass: number; // lowshelf gain (dB)
  treble: number; // highshelf gain (dB)
  comp: { threshold: number; ratio: number; knee: number };
  makeup: number; // output gain (linear)
}

const PRESETS: Record<EnhancePreset, PresetParams> = {
  off: { bass: 0, treble: 0, comp: { threshold: 0, ratio: 1, knee: 0 }, makeup: 1.0 },
  bass: { bass: 9, treble: 1, comp: { threshold: -18, ratio: 3, knee: 20 }, makeup: 1.05 },
  vocal: { bass: -3, treble: 5, comp: { threshold: -20, ratio: 3, knee: 20 }, makeup: 1.05 },
  loud: { bass: 4, treble: 4, comp: { threshold: -28, ratio: 6, knee: 25 }, makeup: 1.6 },
};

function applyPreset(graph: Graph, preset: EnhancePreset) {
  const p = PRESETS[preset];
  const t = graph.ctx.currentTime;
  // Smooth ramps avoid clicks when switching presets mid-playback.
  graph.bass.gain.setTargetAtTime(p.bass, t, 0.05);
  graph.treble.gain.setTargetAtTime(p.treble, t, 0.05);
  graph.comp.threshold.setTargetAtTime(p.comp.threshold, t, 0.05);
  graph.comp.ratio.setTargetAtTime(p.comp.ratio, t, 0.05);
  graph.comp.knee.setTargetAtTime(p.comp.knee, t, 0.05);
  graph.makeup.gain.setTargetAtTime(p.makeup, t, 0.05);
}

/**
 * Routes an <audio> element through a Web Audio graph (bass/treble shelves +
 * dynamics compressor + makeup gain) for real-time enhancement.
 *
 * Returns `activate()`, which must be called from a user gesture (e.g. play or
 * choosing a preset) so the AudioContext is allowed to start.
 */
export function useAudioEnhancer(
  audioRef: React.RefObject<HTMLAudioElement | null>,
  preset: EnhancePreset
) {
  const presetRef = useRef(preset);
  presetRef.current = preset;

  const activate = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;

    let graph = graphCache.get(el);
    if (!graph) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        const ctx = new Ctor();
        const source = ctx.createMediaElementSource(el);
        const bass = ctx.createBiquadFilter();
        bass.type = "lowshelf";
        bass.frequency.value = 220;
        const treble = ctx.createBiquadFilter();
        treble.type = "highshelf";
        treble.frequency.value = 3200;
        const comp = ctx.createDynamicsCompressor();
        const makeup = ctx.createGain();
        source.connect(bass);
        bass.connect(treble);
        treble.connect(comp);
        comp.connect(makeup);
        makeup.connect(ctx.destination);
        graph = { ctx, source, bass, treble, comp, makeup };
        graphCache.set(el, graph);
        applyPreset(graph, presetRef.current);
      } catch (err) {
        // Already connected / unsupported — fall back to plain playback.
        console.warn("[enhancer] init skipped:", err);
        return;
      }
    }
    if (graph.ctx.state === "suspended") {
      graph.ctx.resume().catch(() => undefined);
    }
  }, [audioRef]);

  // Re-apply when the preset changes, if the graph is already live.
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const graph = graphCache.get(el);
    if (graph) applyPreset(graph, preset);
  }, [preset, audioRef]);

  return { activate };
}
