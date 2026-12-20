# Shloka Vaani — REST API Documentation

All endpoints are served under `/api/*` by `server.ts` (Express) and shared by web and future mobile clients (React Native / Expo).

## Health & State
- `GET /api/health` — Returns `{ ok, service, geminiConfigured }`.
- `GET /api/state` — Returns full hydrated state (`scriptures`, `bookmarks`, `progress`, `playbackHistory`, `conversations`, `settings`, `lastActive`, `audioProviderInfo`).

## Scripture Library
- `GET /api/scriptures` — Lists all scriptures and nested chapters/shlokas.
- `POST /api/scriptures` — Saves a reviewed scripture with `{ title, sanskritTitle?, category?, fileName?, fileFormat?, drafts[] }`.
- `PATCH /api/scriptures/:id` — Renames a scripture `{ title }`.
- `DELETE /api/scriptures/:id` — Removes a scripture and cleans associated bookmarks/progress.
- `POST /api/scriptures/extract` — `multipart/form-data` (`file`): extracts text from `.txt` (UTF-8), `.docx` (Mammoth), `.pdf`, `.jpg`, `.png` (Gemini multimodal OCR). Legacy `.doc` returns an explicit conversion notice. Never marks failed extraction as successful.

## Shlokas
- `PATCH /api/shlokas/:id` — Updates Devanagari text, transliteration, translation, verification status, or `verifiedRecordingUrl` (`http://` / `https://` only).
- `POST /api/shlokas/:id/analyze` — Runs AI-assisted word-by-word padaccheda draft generation. Newly generated rows are marked `uncertain` until human-verified.

## Learning State
- `POST /api/bookmarks/toggle` — `{ shlokaId }` toggles bookmark.
- `POST /api/progress` — `{ shlokaId, status, playCount? }` updates studied/practiced progress and recent reading history.
- `POST /api/playback-history` — Records a playback session.
- `PATCH /api/settings` — Updates theme, default voice, recitation style, commentary default, and explanation depth.

## AI Sanskrit Teacher
- `POST /api/teacher/chat` — `{ shlokaId, question, commentaryId?, sessionKey? }` returns `{ teacherMessage, messages }`. Grounds answers strictly in active scripture context wrapped in `<scripture_data>` delimiters. Returns detected playback `command` (`play`, `play_slow`, `pause`, `resume`, `replay`, `repeat_line`, `explain_word`, `next_shloka`, `prev_shloka`, `open_pronunciation`).
- `DELETE /api/teacher/history?sessionKey=...` — Clears conversation history for a scripture session.

## Voice & Pronunciation Engine
- `POST /api/audio/synthesize` — `{ text, languageHint: "sa-IN" | "en-US", style, voice, shlokaId? }` routes through `ModularAudioRouter` (verified recording if attached for full verse, otherwise cached Gemini 3.8 Flash-Lite TTS WAV with explicit `honestyLabel`, or honest fallback if key is unset).
- `POST /api/audio/transcribe` — `{ base64Audio, mimeType }` transcribes recorded speech via `gemini-3.5-transcribe`.
- `POST /api/pronunciation/assess` — `{ base64Audio, mimeType, targetText, targetTransliteration, pronunciationNote? }` transcribes learner audio and returns approximate coaching notes with an explicit disclaimer distinguishing ASR feedback from validated phonetic analysis.
