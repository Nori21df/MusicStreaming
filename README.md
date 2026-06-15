# Sonata — self-hosted music streaming

A production-ready, Spotify-like web app that **indexes a local music folder** and
**streams** it to a polished web player. No mock data — everything you see comes
from files on disk that have been indexed into PostgreSQL.

Built with **Next.js (App Router) + TypeScript**, **PostgreSQL + Prisma**,
**Tailwind CSS**, and **Docker**.

---

## Features

- 📁 **Recursive scan** of a `/music` folder; audio files indexed into PostgreSQL.
- 🎧 **True streaming** with HTTP `Range` requests (seek without downloading the whole file).
- ⏯️ **Full player**: play / pause, seek, volume, mute, queue, next / prev, shuffle, repeat (off / all / one).
- 🔎 **Search**, **sort** (name / duration / size / date), and **pagination**.
- 🌗 **Responsive UI** with **dark mode** (persisted).
- 🔒 **Secure**: path-traversal protection, audio-extension allowlist, and only indexed files are streamable.
- 🐳 **Dockerized** with `docker compose` (app + PostgreSQL).

## Data model (`Track`)

| field         | type       | notes                          |
| ------------- | ---------- | ------------------------------ |
| `id`          | string     | cuid primary key               |
| `displayName` | string     | derived from the file name     |
| `fileName`    | string     | unique, POSIX-relative to root |
| `duration`    | float      | seconds (from audio metadata)  |
| `size`        | int        | bytes                          |
| `createdAt`   | datetime   | first-indexed timestamp        |

## API

| Method | Route                | Description                                                  |
| ------ | -------------------- | ------------------------------------------------------------ |
| `GET`  | `/api/music`         | List tracks. Query: `q`, `sort`, `order`, `page`, `limit`.   |
| `GET`  | `/api/music/:id`     | Single track metadata.                                       |
| `GET`  | `/music/:fileName`   | Stream the audio file (supports `Range`, nested paths).      |
| `POST` | `/api/scan`          | Re-index the library. Requires `Authorization: Bearer <SCAN_SECRET>` if set. |

Example (client): `playMusic(`/music/${music.fileName}`)`

---

## Run with Docker (recommended)

1. Put your audio files in `./music` (or edit the bind mount in `docker-compose.yml`).
2. Change `SCAN_SECRET` in `docker-compose.yml` to a long random value.
3. Start everything:

   ```bash
   docker compose up --build
   ```

On startup the app container runs migrations, scans the library, and serves on
**http://localhost:3000**.

### Re-scan after adding files

```bash
curl -X POST http://localhost:3000/api/scan \
  -H "Authorization: Bearer <SCAN_SECRET>"
```

---

## Local development

Requires Node.js 20+ and a PostgreSQL instance.

```bash
# 1. Install deps
npm install

# 2. Configure env
cp .env.example .env
#   - set DATABASE_URL to your local Postgres
#   - set MUSIC_DIR to a real folder, e.g. C:/Users/you/Music  (Windows)
#                                       or /home/you/Music     (macOS/Linux)

# 3. Apply the schema
npm run prisma:migrate     # or: npm run db:push

# 4. Generate the Prisma client (also runs during build)
npm run prisma:generate

# 5. Index your music
npm run scan

# 6. Start the dev server
npm run dev
```

Open http://localhost:3000.

---

## How streaming works

`/music/:fileName` is a Node.js route handler. For each request it:

1. Decodes the path and **resolves it inside `MUSIC_DIR`**, rejecting anything
   that escapes the root (path-traversal protection).
2. Verifies the extension is an **allowed audio type**.
3. Confirms the file is **indexed in the database** (no arbitrary file reads).
4. Honors the `Range` header, returning `206 Partial Content` with the correct
   `Content-Range` / `Content-Length`, or `200` for the full file, streamed via
   `fs.createReadStream` (constant memory, any file size).

## Environment variables

| variable       | description                                              |
| -------------- | -------------------------------------------------------- |
| `DATABASE_URL` | PostgreSQL connection string.                            |
| `MUSIC_DIR`    | Absolute path to the music library (default `/music`).   |
| `SCAN_SECRET`  | Bearer token required by `POST /api/scan` (recommended). |

## Project layout

```
src/
  app/
    api/music/route.ts          GET /api/music  (list + search + sort + paginate)
    api/music/[id]/route.ts     GET /api/music/:id
    api/scan/route.ts           POST /api/scan
    music/[...path]/route.ts    GET /music/:fileName  (range streaming)
    layout.tsx, page.tsx, globals.css
  components/                   Player, Library, TrackRow, SearchSort, Pagination, …
  lib/                          prisma, config, scanner, format helpers
  store/player.ts               Zustand playback store
prisma/                         schema + initial migration
scripts/scan.ts                 CLI indexer (npm run scan)
```
