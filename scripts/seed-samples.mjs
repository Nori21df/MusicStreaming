// Dev helper: writes a few short, audible sine-tone WAV files into ./music
// so the dev environment is immediately playable. Safe to delete.
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function sineWav(freq, seconds, rate = 44100, amp = 0.25) {
  const n = Math.floor(seconds * rate);
  const dataSize = n * 2; // 16-bit mono
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);
  const fade = 0.05 * rate;
  for (let i = 0; i < n; i++) {
    let env = 1;
    if (i < fade) env = i / fade;
    if (i > n - fade) env = (n - i) / fade;
    const s = Math.sin((2 * Math.PI * freq * i) / rate) * amp * env;
    buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(s * 32767))), 44 + i * 2);
  }
  return buf;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const base = path.resolve(here, "..", "music");
mkdirSync(base, { recursive: true });
mkdirSync(path.join(base, "Demo Album"), { recursive: true });

writeFileSync(path.join(base, "Ambient Tone (A4).wav"), sineWav(440, 3));
writeFileSync(path.join(base, "Mellow Pad (C5).wav"), sineWav(523.25, 4));
writeFileSync(path.join(base, "Demo Album", "Nested Track (E5).wav"), sineWav(659.25, 5));

console.log("Sample WAVs written to", base);
