// Downloads the official yt-dlp binary into ./bin for the YouTube import feature.
// Usage: npm run setup:ytdlp
import { createWriteStream } from "node:fs";
import { mkdir, chmod } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const isWin = process.platform === "win32";
const asset = isWin ? "yt-dlp.exe" : process.platform === "darwin" ? "yt-dlp_macos" : "yt-dlp";
const url = `https://github.com/yt-dlp/yt-dlp/releases/latest/download/${asset}`;

const here = path.dirname(fileURLToPath(import.meta.url));
const binDir = path.join(here, "..", "bin");
const dest = path.join(binDir, isWin ? "yt-dlp.exe" : "yt-dlp");

await mkdir(binDir, { recursive: true });
console.log(`Downloading ${url} ...`);
const res = await fetch(url, { redirect: "follow" });
if (!res.ok || !res.body) {
  console.error(`Download failed: HTTP ${res.status}`);
  process.exit(1);
}
await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
if (!isWin) await chmod(dest, 0o755);
console.log(`Saved yt-dlp to ${dest}`);
console.log("Note: ffmpeg must also be on your PATH for MP3 extraction.");
