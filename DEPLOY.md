# Deployment notes (read before hosting)

This app was built to run on a machine with a **persistent filesystem**: it
scans a local `/music` folder, streams files from disk with HTTP range
requests, stores metadata in a local DB, and shells out to the `yt-dlp` and
`ffmpeg` binaries for YouTube import.

## ⚠️ Vercel will NOT run this as-is

Vercel's serverless runtime has:

- **No persistent / writable disk** — uploaded and YouTube-imported files would
  vanish between requests, and there's nowhere to keep the library.
- **No way to stream large files from disk** — functions return quickly and
  aren't meant to serve big media bodies.
- **SQLite won't persist** — `prisma/dev.db` is wiped on every cold start.
- **No `yt-dlp` / `ffmpeg` binaries** — and the long download/transcode would
  exceed serverless execution limits anyway.

So the current architecture is fundamentally incompatible with Vercel.

## Two realistic paths

### A. Easiest — host on a platform with a real disk (recommended)

Deploy the existing app (almost unchanged) to a container/VM host that gives you
a **persistent volume** and lets you run binaries:

- **Railway / Render / Fly.io / a VPS** (Docker).
- Use the included `Dockerfile` (switch Prisma to PostgreSQL — see below).
- Mount a volume at `/music` for the library.
- Add `ffmpeg` to the image and run `npm run setup:ytdlp` (or `apt-get install yt-dlp`).
- Provide a managed **PostgreSQL** (Neon, Railway PG, etc.) via `DATABASE_URL`.

Changes needed:
1. `prisma/schema.prisma`: set `provider = "postgresql"` (currently `sqlite` for
   local dev).
2. Re-add case-insensitive search in `src/app/api/music/route.ts`
   (`mode: "insensitive"` — Postgres-only).
3. Run `prisma migrate deploy` (generate an initial migration first) or
   `prisma db push`.

### B. Go fully serverless (bigger rewrite, then Vercel works)

If you specifically want Vercel:

1. **Database** → Vercel Postgres / Neon (`DATABASE_URL`).
2. **Audio storage** → object storage (Vercel Blob, AWS S3, or Cloudflare R2).
   Upload writes to the bucket; the player streams via a public/presigned URL or
   a proxy route — no local disk.
3. **YouTube import** → move it off the request path: a separate worker/queue
   (or a small always-on box) running `yt-dlp` + `ffmpeg` that uploads the
   result to the bucket. Serverless functions can't run those binaries.
4. The `/music/:fileName` streaming route and the disk scanner get replaced by
   bucket-backed equivalents.

## Secrets / env on any host

Set these as environment variables (never commit `.env`):

- `DATABASE_URL`
- `MUSIC_DIR` (path A) — the library mount point
- `SCAN_SECRET`
- `YTDLP_PATH` (optional)

See `README.md` (Docker/Postgres) and `DEV.md` (local SQLite) for the two
existing run modes.
