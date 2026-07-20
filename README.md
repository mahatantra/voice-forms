# Voice Forms

Lean, self-hostable **voice forms** for async mentor Q&A.

Record short voice questions, polish the text (Whisper + optional AI enhance), attach images / YouTube / PDF / Markdown, share one public URL on WhatsApp. Your mentor types answers — **no login for anyone**.

## Stack

- **Bun** + **TypeScript**
- **TanStack Start** (Router + server functions) + **TanStack Query**
- **Vite** + **Nitro** (Bun preset)
- **HeroUI** + **Tailwind CSS v4**
- **SQLite** (local file via **LibSQL** / `@libsql/client`) + **Drizzle ORM**
- **Vercel AI SDK** + **Groq** (Whisper transcription + text enhance)
- **wavesurfer.js** (waveform playback)
- **Silero VAD** (`@ricky0123/vad-web`) — strips silence/gaps after recording
- **RNNoise** (`@shiguredo/rnnoise-wasm`) — background noise suppression
- **oxlint** / **oxfmt**

## Quick start

```bash
bun install
cp .env.example .env
# add GROQ_API_KEY from https://console.groq.com
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) (or the next free port Vite prints).

Without `GROQ_API_KEY`, everything except **Transcribe** and **AI enhance** still works.

### Production

```bash
bun run build
bun run start
```

Data lives under `./.data/` (SQLite + uploads). Mount that directory when containerizing.

### Docker (VPS)

```bash
cp .env.example .env   # set GROQ_API_KEY, ADMIN_PASSWORD
docker compose up -d --build
```

See **[docs/deployment.md](./docs/deployment.md)** for reverse proxy, backups, and updates.

## How it works

| URL | Who | Purpose |
| --- | --- | --- |
| `/` | You | Create a form |
| `/e/:editToken` | You | Private edit link — questions, share, view answers |
| `/f/:formId` | Mentor | Public form — read questions, type answers |
| `/admin` | You | Password-gated list of all forms (`ADMIN_PASSWORD`) |

- Creating a form issues a **public id** and a long **edit token**.
- Bookmark `/e/...` (also stored lightly in `localStorage` as a convenience list seed).
- Anyone with the public link can answer; answers auto-save.
- One shared answer set per question (collaborative, not multi-respondent).

## Environment

| Variable | Required | Description |
| --- | --- | --- |
| `GROQ_API_KEY` | For AI features | Transcription + enhance |
| `ADMIN_PASSWORD` | For `/admin` | Shared word that unlocks the all-forms list |
| `DB_FILE_NAME` | No | SQLite path (default `./.data/voice-forms.db`) |
| `DATABASE_URL` | No | Alias for `DB_FILE_NAME` |
| `DATA_DIR` | No | Data root; uploads at `$DATA_DIR/uploads` (default: DB directory) |
| `NITRO_PRESET` | No | Build target (default `bun`) |

## Scripts

```bash
bun run dev          # Vite + Nitro (one process)
bun run build        # Client + Nitro server
bun run start        # Bun production server
bun run db:generate  # Drizzle: schema → SQL migration
bun run db:migrate   # Apply migrations (also runs on app boot)
bun run lint         # oxlint
bun run fmt          # oxfmt
```

## Scope (v1)

- No auth / multi-tenant accounts
- Images, YouTube embeds, PDF & Markdown attachments
- Optional answer voice + screenshot
- Forms stay open; no draft/publish workflow

Built to stay intentionally small.
