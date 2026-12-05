# GracePath

**Tagline:** Walk by Faith. Live by Grace.

GracePath is a mobile-first, offline-ready Christian spiritual companion PWA built with Next.js App Router, TypeScript, Tailwind CSS, Zustand, MiniSearch, and a Cloudflare Worker powered by Cloudflare Workers AI.

## Project Structure

- `src/app/` — Next.js App Router pages (`/`, `/bible`, `/pray`, `/listen`, `/explore`, `/settings`)
- `src/data/` — Public-domain scripture (`WEB`, `KJV`), traditional prayers, Rosary mysteries, devotionals, and topics
- `src/stores/` — Zustand persisted local state (bookmarks, highlights, notes, Rosary/Jesus Prayer progress, preferences)
- `src/lib/` — MiniSearch offline index & RAG context retrieval, Web Speech API TTS & Web Audio chime
- `worker/` — Cloudflare Worker (`gracepath-ai-worker`) using Cloudflare Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`)

## Commands

```bash
# Web app
pnpm install
pnpm typecheck
pnpm test
pnpm build

# Cloudflare Worker
cd worker
pnpm install
pnpm test
pnpm deploy:api
```
