# Tech stack

Living document of libraries, tools, and architectural choices for **Voice Forms**.  
**Agents / contributors:** when you add a dependency or make a stack choice, update this file.

---

## Product constraints

| Choice | Decision |
| --- | --- |
| Hosting | Self-hostable, lean, no paid SaaS required for core flow |
| Auth | No user accounts; secret **edit token** URLs; optional static **admin password** |
| Database | Local **SQLite** file under `.data/` |
| Uploads | Local filesystem under `.data/uploads/` |
| AI | **Groq** free-tier API (Whisper + LLM) via Vercel AI SDK |
| UI | **HeroUI v3** + **Tailwind CSS v4** |

---

## Runtime & language

| Piece | Package / tool | Notes |
| --- | --- | --- |
| Runtime / package manager | **Bun** | Prefer `bun` over npm/pnpm/yarn for install, scripts, and prod start |
| Language | **TypeScript** (`typescript` ^5.9) | `strict`, path alias `~/*` → `./src/*` |
| Module system | ESM | `"type": "module"` |

---

## App framework

| Piece | Package | Notes |
| --- | --- | --- |
| Full-stack framework | `@tanstack/react-start` | Server functions + file routes + SSR |
| Router | `@tanstack/react-router` | File-based routes under `src/routes/` |
| Data / SSR query bridge | `@tanstack/react-query`, `@tanstack/react-router-with-query` | `routerWithQueryClient` |
| UI library | `react`, `react-dom` ^19 | |

### Routing conventions

| Path | Role |
| --- | --- |
| `/` | Landing + create form |
| `/e/$editToken` | Private editor (creator) |
| `/f/$formId` | Public respond view |
| `/admin` | Password-gated list of all forms |
| `/api/files/$id` | Upload file serving (base64url-encoded relative path) |

Server-only modules: prefer `*.server.ts` / `env.server.ts` patterns so client bundles stay clean.

---

## Build & tooling

| Piece | Package | Notes |
| --- | --- | --- |
| Bundler / dev server | `vite` ^8 | `bun run dev` → `vite dev` |
| React plugin | `@vitejs/plugin-react` | After TanStack Start plugin |
| Server / deploy adapter | `nitro` (Bun preset) | `NITRO_PRESET` env override |
| CSS | `tailwindcss` ^4 + `@tailwindcss/vite` | No separate PostCSS config |
| Lint | `oxlint` | `bun run lint` |
| Format | `oxfmt` | `bun run fmt` |
| Types | `@types/node`, `@types/react`, `@types/react-dom`, `@types/bun` | |

### Vite notes

- Custom plugin **`voice-forms-serve-uploads`** serves `/api/files/*` in **dev** so `<img>` / media requests (`Sec-Fetch-Dest: image|audio`) are not short-circuited by Nitro’s asset middleware ([TanStack/router#7403](https://github.com/TanStack/router/issues/7403)).
- `optimizeDeps.exclude`: `onnxruntime-web` (Silero VAD / ORT).
- Static VAD assets live in `public/vad/`.

---

## UI

| Piece | Package | Notes |
| --- | --- | --- |
| Component library | `@heroui/react` **v3** | Compound components (`Button`, `Modal`, `Input`, `TextArea`, …) |
| HeroUI styles | `@heroui/styles` | `@import "@heroui/styles"` in CSS |
| Overlay state | `useOverlayState` from HeroUI | Controlled modals |
| Icons / motion | No framer-motion | HeroUI v3 does not require it |

---

## Database & storage

| Piece | Package | Notes |
| --- | --- | --- |
| SQLite driver | `@libsql/client` | `file:` URL — works under Node (Vite SSR) and Bun |
| ORM | `drizzle-orm` | Schema in `src/db/schema.ts` |
| Migrations | `drizzle-kit` | `bun run db:generate` / `db:migrate`; also migrate on `ensureDb()` |
| IDs | `nanoid` | Custom alphabets for form id / edit token |

### Data layout

```
.data/
  voice-forms.db          # SQLite (override: DB_FILE_NAME / DATABASE_URL)
  uploads/<formId>/…      # voice, images, files
```

Env helpers: `src/lib/env.server.ts` (`getDatabasePath`, `getDataDir`, `getUploadsDir`, `getAdminPassword`, `requireGroqApiKey`).

---

## Validation

| Piece | Package | Notes |
| --- | --- | --- |
| Schema validation | `zod` ^4 | Server function `.validator(...)` |

---

## AI

| Piece | Package | Notes |
| --- | --- | --- |
| AI SDK core | `ai` | `transcribe`, `generateText` |
| Groq provider | `@ai-sdk/groq` | Whisper + chat models |
| Transcription model | `whisper-large-v3-turbo` (via Groq) | Question voice → text |
| Enhance model | `llama-3.3-70b-versatile` (via Groq) | Optional question text polish |

Requires `GROQ_API_KEY` in `.env`.

---

## Audio pipeline (client)

Order after the user stops recording:

1. Decode browser blob → mono float  
2. **RNNoise** — background noise  
3. **Silero VAD** — strip silence / long gaps  
4. Encode **16-bit WAV** for universal playback  
5. Upload + **WaveSurfer** preview  

| Piece | Package | Notes |
| --- | --- | --- |
| Noise suppression | `@shiguredo/rnnoise-wasm` | 48 kHz frames; WASM self-contained |
| Voice activity | `@ricky0123/vad-web` | Silero ONNX via browser |
| ONNX runtime | `onnxruntime-web` | WASM under `public/vad/` |
| Waveform player | `wavesurfer.js` ^7 | `src/components/AudioPlayer.tsx` |
| In-house helpers | `src/lib/audio-*.ts` | `audio-clean`, `audio-rnnoise`, `audio-vad`, `audio-wav` |

**SSR rule:** load VAD / RNNoise / WaveSurfer only via **`import()` inside browser handlers** (never top-level static imports from route modules). `onnxruntime-web` uses `require` and breaks server/Rolldown SSR.

### Static assets (`public/vad/`)

| File | Purpose |
| --- | --- |
| `silero_vad_legacy.onnx` | Silero VAD model |
| `ort-wasm-simd-threaded.wasm` (+ related `.mjs` / jsep variants) | onnxruntime-web |

---

## Media serving

| Piece | Location | Notes |
| --- | --- | --- |
| Path encoding | `publicFileUrl` / `decodePublicFileId` | base64url of `formId/file.ext` (avoids Vite extension traps) |
| Shared reader | `src/lib/serve-upload.ts` | MIME map, Range/`bytes=0-` fix, used by route + Vite plugin |
| Server route | `src/routes/api/files.$id.ts` | Production / non-asset fetch paths |
| Dev middleware | `vite.config.ts` → `serveUploadsPlugin` | Fixes `<img>` / media `Sec-Fetch-Dest` 404s in dev |

**Important:** open-ended Range headers (`bytes=0-`) must mean EOF; empty end must not parse as `0`.

---

## Security / access (intentionally minimal)

| Mechanism | Implementation |
| --- | --- |
| Form edit access | Un-guessable `editToken` in URL `/e/...` |
| Admin list | Cookie after `ADMIN_PASSWORD` match (`src/server/admin.server.ts`) |
| No sessions table | Static password hash cookie, not multi-user auth |

---

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `GROQ_API_KEY` | For AI | Transcription + enhance |
| `ADMIN_PASSWORD` | For `/admin` | Unlock all-forms list |
| `DB_FILE_NAME` | No | SQLite path (preferred name) |
| `DATABASE_URL` | No | Alias for DB path |
| `DATA_DIR` | No | Data root (default: DB directory) |
| `NITRO_PRESET` | No | Default `bun` |

See `.env.example`.

---

## npm dependencies (inventory)

### Runtime (`dependencies`)

| Package | Role |
| --- | --- |
| `@ai-sdk/groq` | Groq provider |
| `@heroui/react` | UI components |
| `@heroui/styles` | UI CSS / theme |
| `@libsql/client` | SQLite access |
| `@ricky0123/vad-web` | Silero VAD |
| `@shiguredo/rnnoise-wasm` | RNNoise |
| `@tanstack/react-query` | Query client |
| `@tanstack/react-router` | Router |
| `@tanstack/react-router-with-query` | Router ↔ Query integration |
| `@tanstack/react-start` | Start framework |
| `ai` | Vercel AI SDK |
| `drizzle-orm` | ORM |
| `nanoid` | IDs |
| `onnxruntime-web` | ONNX WASM runtime |
| `react` / `react-dom` | UI runtime |
| `wavesurfer.js` | Waveform player |
| `zod` | Validation |

### Dev (`devDependencies`)

| Package | Role |
| --- | --- |
| `@tailwindcss/vite` | Tailwind Vite plugin |
| `@types/*` | Type definitions |
| `@vitejs/plugin-react` | React transform |
| `drizzle-kit` | Migrations CLI |
| `nitro` | Server output / Bun preset |
| `oxfmt` / `oxlint` | Format / lint |
| `tailwindcss` | Utility CSS |
| `typescript` | Types / editor |
| `vite` | Build + dev |

---

## Scripts

| Script | Command purpose |
| --- | --- |
| `dev` | Vite + Nitro dev |
| `build` | Production client + server |
| `start` | Run Bun server from `.output` |
| `db:generate` | Drizzle generate SQL from schema |
| `db:migrate` | Apply migrations |
| `lint` | oxlint |
| `fmt` / `fmt:check` | oxfmt |

---

## Intentionally not used (yet)

Document so agents do not reintroduce without discussion:

- User login / OAuth / Better Auth  
- Cloud object storage (S3/R2) — local disk only for now  
- Filler-word removal in audio (um/uh) — only silence (VAD) + noise (RNNoise)  
- ffmpeg server-side processing  
- Cleanvoice / Adobe Podcast / other paid audio cleaners  
- framer-motion  

---

## Deployment

- **Docker:** `Dockerfile` + `docker-compose.yml` (see [deployment.md](./deployment.md))
- Base image: `oven/bun:1-alpine`
- Runtime data volume: `/data` (`DATA_DIR`, `DB_FILE_NAME`)

## How to extend this doc

When you change the stack:

1. Add/remove the package in the inventory tables.  
2. Note **why** in the relevant section (one line is enough).  
3. Call out any **dev-only vs prod** quirks (like the file-serving middleware).  
4. Keep the product lean — prefer one solid library over three partial ones.
