-- SHLOKA VAANI — Reference PostgreSQL / Supabase Schema
-- Mirrors the active server/store.ts repository model for scaling to multi-user cloud hosting.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scriptures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  sanskrit_title TEXT,
  language TEXT NOT NULL DEFAULT 'Sanskrit',
  category TEXT NOT NULL DEFAULT 'Uploaded Scripture',
  description TEXT,
  file_url TEXT,
  file_format TEXT,
  processing_status TEXT NOT NULL DEFAULT 'ready'
    CHECK (processing_status IN ('uploading','processing','extracting','reviewing','ready','failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chapters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scripture_id UUID NOT NULL REFERENCES scriptures(id) ON DELETE CASCADE,
  chapter_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  sanskrit_title TEXT,
  UNIQUE (scripture_id, chapter_number)
);

CREATE TABLE IF NOT EXISTS shlokas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scripture_id UUID NOT NULL REFERENCES scriptures(id) ON DELETE CASCADE,
  chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  verse_number TEXT NOT NULL,
  original_text TEXT NOT NULL,
  transliteration TEXT,
  translation TEXT,
  translation_source TEXT,
  meter TEXT,
  pronunciation_note TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (verification_status IN ('verified','pending_review','draft')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS word_breakdowns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shloka_id UUID NOT NULL REFERENCES shlokas(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  sanskrit_word TEXT NOT NULL,
  transliteration TEXT,
  meaning TEXT NOT NULL,
  pronunciation_guide TEXT,
  grammatical_notes TEXT,
  contextual_meaning TEXT,
  certainty TEXT NOT NULL DEFAULT 'uncertain' CHECK (certainty IN ('verified','uncertain'))
);

CREATE TABLE IF NOT EXISTS audio_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shloka_id UUID NOT NULL REFERENCES shlokas(id) ON DELETE CASCADE,
  audio_url TEXT NOT NULL,
  voice_type TEXT NOT NULL,
  recitation_style TEXT NOT NULL,
  source_kind TEXT NOT NULL CHECK (source_kind IN ('verified_recording','gemini_tts_synthesis')),
  duration_seconds NUMERIC(8,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS learning_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scripture_id UUID NOT NULL REFERENCES scriptures(id) ON DELETE CASCADE,
  chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  shloka_id UUID NOT NULL REFERENCES shlokas(id) ON DELETE CASCADE,
  completion_status TEXT NOT NULL CHECK (completion_status IN ('in_progress','studied','practiced')),
  play_count INTEGER NOT NULL DEFAULT 0,
  last_studied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, shloka_id)
);

CREATE TABLE IF NOT EXISTS bookmarks (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shloka_id UUID NOT NULL REFERENCES shlokas(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, shloka_id)
);

CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scripture_id UUID NOT NULL REFERENCES scriptures(id) ON DELETE CASCADE,
  current_shloka_id UUID REFERENCES shlokas(id) ON DELETE SET NULL,
  conversation_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scriptures_user ON scriptures(user_id);
CREATE INDEX IF NOT EXISTS idx_shlokas_chapter ON shlokas(chapter_id);
CREATE INDEX IF NOT EXISTS idx_words_shloka ON word_breakdowns(shloka_id, position);
CREATE INDEX IF NOT EXISTS idx_progress_user ON learning_progress(user_id, last_studied_at DESC);
