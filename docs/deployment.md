# Deployment (Docker / VPS)

How to run **Voice Forms** on a remote VPS with Docker Compose.

Related: [tech-stack.md](./tech-stack.md)

---

## What you get

| Piece | Purpose |
| --- | --- |
| `Dockerfile` | Multi-stage Bun build → slim runtime image |
| `docker-compose.yml` | One service, port map, env, persistent volume |
| Volume `voice-forms-data` | SQLite + uploads at `/data` inside the container |

---

## Prerequisites

On the VPS:

- Docker Engine + Docker Compose plugin (`docker compose version`)
- Ports: `3000` free (or set `HOST_PORT`)
- Optional: reverse proxy (Caddy / nginx / Traefik) for HTTPS

On your machine (to ship code): git access to this repo.

---

## 1. Configure secrets

On the VPS, in the project directory:

```bash
cp .env.example .env
```

Edit `.env` at minimum:

```env
GROQ_API_KEY=gsk_...          # Whisper + AI enhance
ADMIN_PASSWORD=your-secret-word   # unlocks /admin
# HOST_PORT=3000              # optional host bind port
```

Compose reads `GROQ_API_KEY` and `ADMIN_PASSWORD` from the environment / `.env` next to `docker-compose.yml`.

> Do **not** commit `.env`. It is gitignored and excluded from the Docker build context.

---

## 2. Build and start

```bash
docker compose up -d --build
```

Check:

```bash
docker compose ps
docker compose logs -f voice-forms
curl -sS -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/
```

Open `http://YOUR_SERVER_IP:3000` (or your domain if proxied).

---

## 3. Data persistence

| Host / Docker | Container |
| --- | --- |
| Volume `voice-forms-data` | `/data` |
| SQLite | `/data/voice-forms.db` |
| Uploads | `/data/uploads/` |

Env inside the container (set by Compose):

- `DATA_DIR=/data`
- `DB_FILE_NAME=/data/voice-forms.db`

Migrations run automatically on first request (`ensureDb` + `drizzle/` SQL shipped in the image).

### Backup

```bash
# Stop writes briefly if you want a consistent copy
docker compose stop voice-forms

docker run --rm \
  -v voice-forms-data:/data \
  -v "$(pwd)/backup:/backup" \
  alpine tar czf /backup/voice-forms-data-$(date +%Y%m%d).tgz -C /data .

docker compose start voice-forms
```

### Restore

```bash
docker compose stop voice-forms
docker run --rm \
  -v voice-forms-data:/data \
  -v "$(pwd)/backup:/backup" \
  alpine sh -c "rm -rf /data/* && tar xzf /backup/voice-forms-data-YYYYMMDD.tgz -C /data"
docker compose start voice-forms
```

---

## 4. Update to a new version

```bash
git pull
docker compose up -d --build
```

The named volume is **not** deleted on rebuild, so forms and uploads remain.

To wipe everything (destructive):

```bash
docker compose down -v
```

---

## 5. HTTPS reverse proxy (recommended)

Point your proxy at `127.0.0.1:3000`. Example **Caddy** snippet:

```caddy
forms.example.com {
  reverse_proxy 127.0.0.1:3000
}
```

Example **nginx** location:

```nginx
location / {
  proxy_pass http://127.0.0.1:3000;
  proxy_http_version 1.1;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto $scheme;
  client_max_body_size 50m;  # voice + images
}
```

---

## 6. Useful commands

```bash
docker compose logs -f          # live logs
docker compose restart          # restart app
docker compose down             # stop (keep volume)
docker compose build --no-cache # clean rebuild
```

---

## 7. Image-only (no Compose)

```bash
docker build -t voice-forms .
docker run -d --name voice-forms --restart unless-stopped \
  -p 3000:3000 \
  -e GROQ_API_KEY=gsk_... \
  -e ADMIN_PASSWORD=your-secret-word \
  -e DATA_DIR=/data \
  -e DB_FILE_NAME=/data/voice-forms.db \
  -v voice-forms-data:/data \
  voice-forms
```

---

## 8. Troubleshooting

| Symptom | Check |
| --- | --- |
| Container exits immediately | `docker compose logs voice-forms` |
| Empty app / no forms after upgrade | Volume still mounted? `docker volume ls` |
| Transcribe / AI enhance fail | `GROQ_API_KEY` set in compose env? |
| `/admin` locked | `ADMIN_PASSWORD` set and matching? |
| Large upload fails behind proxy | Raise `client_max_body_size` / proxy body limits |
| Dev-only image 404s on VPS | Production uses Nitro server routes; report if `/api/files/...` 404s in prod |

---

## Architecture (runtime)

```
Internet → (optional TLS proxy) → :3000 → Bun + Nitro (.output/server)
                                         ↕
                              volume /data (SQLite + uploads)
```

Client-side VAD/RNNoise/WaveSurfer assets are built into the static client bundle / `public` output; they run in the **browser**, not in the container CPU path for recording cleanup.
