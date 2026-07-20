# Voice Forms — production image (Bun + Nitro)
# Build:  docker build -t voice-forms .
# Run:    see docker-compose.yml or docs/deployment.md

# ── deps ──────────────────────────────────────────────
FROM oven/bun:1-alpine AS deps
WORKDIR /app

COPY package.json bun.lock ./
# Install all deps (devDeps needed for vite/nitro build)
RUN bun install --frozen-lockfile

# ── build ─────────────────────────────────────────────
FROM oven/bun:1-alpine AS build
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NITRO_PRESET=bun
# Client-side VAD assets must be present under public/vad before build
RUN bun run build

# ── runtime ───────────────────────────────────────────
FROM oven/bun:1-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    DATA_DIR=/data \
    DB_FILE_NAME=/data/voice-forms.db

# App server output only (no full node_modules)
COPY --from=build /app/.output ./.output
COPY --from=build /app/package.json ./
# Drizzle SQL migrations (applied on first boot via ensureDb)
COPY --from=build /app/drizzle ./drizzle

# Persistent data (SQLite + uploads) — mount a volume here
RUN mkdir -p /data/uploads && chown -R bun:bun /data /app

USER bun
EXPOSE 3000

# Health: process listens on PORT (Nitro/Bun server)
CMD ["bun", "run", ".output/server/index.mjs"]
