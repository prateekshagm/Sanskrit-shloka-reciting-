# Shloka Vaani — Local Setup & Architecture Guide

## Running Locally
1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` to `.env`):
   ```
   GEMINI_API_KEY="your_server_side_key"
   APP_URL="http://localhost:3000"
   ```
3. Start development server (Express + Vite middleware on port 3000):
   ```bash
   npm run dev
   ```
4. Build and run production server:
   ```bash
   npm run build
   npm start
   ```

## Unit Tests
Run core pure-logic tests (file validation, verse boundary parsing, Devanagari numeral conversion, voice command parser, search, prompt sanitization):
```bash
npx --yes tsx --test src/utils/sanskrit.test.ts
```

## Architecture Overview
- `src/components/` — Modular React views (Home Dashboard, Scripture Library & Upload Review, Shloka Reader & Word-by-Word Learning, AI Sanskrit Teacher, Pronunciation Practice, Settings & Bookmarks, Persistent Audio Player).
- `src/utils/sanskrit.ts` — Pure domain helpers decoupled from UI.
- `server.ts` — Express REST API mounting Vite in dev and serving `dist/` in production.
- `server/store.ts` — Atomic file-backed persistence (`data/store.json`). Replace with PostgreSQL/Supabase using `docs/schema.sql` for multi-user deployment.
- `server/audioProvider.ts` — Pluggable `AudioProvider` router supporting verified human recordings and Gemini 3.8 Flash-Lite TTS with WAV caching.
- `server/gemini.ts` — Server-side `@google/genai` integration using the Interactions API (`gemini-helium`, `gemini-3.8-flash-lite-tts`, `gemini-3.5-transcribe`).

## Security Notes
- `GEMINI_API_KEY` stays strictly server-side.
- Uploaded documents are size- and extension-checked in memory and treated as untrusted data inside `<scripture_data>` prompt boundaries.
- For multi-user cloud hosting, add authentication (Supabase Auth / Firebase Auth) and enforce row-level ownership per `docs/schema.sql`.
