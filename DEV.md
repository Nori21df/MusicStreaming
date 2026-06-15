# Local Windows dev environment (SQLite)

This is a development clone of the project, configured to run on Windows with
**zero external services** — no Docker, no PostgreSQL install. It uses a local
**SQLite** database file instead.

> Production / Docker still uses PostgreSQL (see `README.md`). Only this dev
> copy is wired to SQLite.

## What's different from production

| | Production (`spotify-clone`) | Dev (this folder) |
| --- | --- | --- |
| Database | PostgreSQL | SQLite (`prisma/dev.db`) |
| Prisma `datasource.provider` | `postgresql` | `sqlite` |
| Schema applied via | `prisma migrate deploy` (committed migration) | `prisma db push` |
| Search | `contains` + `mode: "insensitive"` | `contains` (SQLite LIKE is already case-insensitive for ASCII) |
| Music folder | `/music` (Docker volume) | `./music` (in this project) |

## First-time setup

Already done in this folder, but to reproduce from scratch:

```powershell
npm install
npm run db:push        # creates prisma/dev.db from the schema
npm run seed:samples   # writes a few playable sample WAVs into ./music (optional)
npm run scan           # indexes ./music into the DB
```

## Day-to-day

```powershell
npm run dev            # http://localhost:3000
```

- Add your own audio to `./music` (any depth) and re-run `npm run scan`,
  or `POST /api/scan` with `Authorization: Bearer dev-secret`.
- To use your real library instead of `./music`, edit `MUSIC_DIR` in `.env`,
  e.g. `MUSIC_DIR="C:/Users/Nori/Music"`, then `npm run scan`.
- Inspect the DB visually with `npm run prisma:studio`.

## Adding music from the UI

Click **Add music** (top-right of the library) to open the panel:

- **Upload** — drag-and-drop or browse for audio files. They're saved into
  `MUSIC_DIR`, indexed, and appear immediately. `POST /api/upload`
  (`multipart/form-data`, field `file`, repeatable). Max 200 MB/file
  (`MAX_UPLOAD_BYTES`).
- **YouTube import** — paste a video URL. `POST /api/youtube { url }` shells out
  to **yt-dlp** (+ **ffmpeg**) to download the best audio and extract an MP3,
  then indexes it. Requires the yt-dlp binary — run `npm run setup:ytdlp` once
  to fetch it into `./bin` (ffmpeg must be on your PATH).

## Audio enhancement

The ✨ button in the player applies real-time **Web Audio** processing
(bass/treble shelving EQ + a dynamics compressor + makeup gain). Presets:
**Off / Bass Boost / Vocal Clarity / Loudness**. The choice is persisted. It runs
entirely in the browser — nothing is re-encoded server-side.

## New endpoints

| Method   | Route             | Notes |
| -------- | ----------------- | ----- |
| `POST`   | `/api/upload`     | Multipart audio upload → index. |
| `POST`   | `/api/youtube`    | `{ url }` → download audio → index. |
| `PATCH`  | `/api/music/:id`  | Rename a track (`{ displayName }`). |
| `DELETE` | `/api/music/:id`  | Remove a track's DB row **and** its file on disk. |

## Renaming music

Hover a track and click the ✏️ button (or tap on mobile) to edit its name inline;
Enter saves, Esc cancels. This updates `displayName` only — the file on disk is
untouched. `displayName` is treated as **user-editable metadata**: the scanner sets
it from the filename only when first indexing a file and never overwrites it
afterward, so custom names survive re-scans, re-uploads, and re-imports.

## Removing music

Hover a track (or tap, on mobile) and click the 🗑 button to delete it. After a
confirmation it removes both the database row **and the file on disk** — deleting
the file is intentional, otherwise the next scan would just re-add it.

### YouTube import setup & caveats

1. `npm run setup:ytdlp` — downloads the official `yt-dlp` binary into `./bin`
   (gitignored). Override the location with the `YTDLP_PATH` env var, or install
   yt-dlp system-wide and it'll be found on PATH.
2. Ensure **ffmpeg** is on your PATH (used to extract MP3). Check: `ffmpeg -version`.

Notes:
- Requires outbound network access. YouTube actively rate-limits/blocks
  automated downloads, so it can still fail intermittently — the API returns a
  `502` (with yt-dlp's error) or `503` if the binary is missing.
- yt-dlp updates frequently to keep up with YouTube; re-run `setup:ytdlp` (or
  `yt-dlp -U`) if imports start failing.
- Respect copyright and YouTube's Terms of Service — import only what you're
  permitted to.

## Notes

- `.env`, `prisma/dev.db`, and `./music` are gitignored. Run `seed:samples`
  again on a fresh checkout if you want the demo tracks back.
- The sample WAVs are short sine tones generated locally — real audio files,
  not mock DB rows. Delete them anytime.
