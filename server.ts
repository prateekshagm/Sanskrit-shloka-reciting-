import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import mammoth from 'mammoth';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type {
  ChatMessage,
  ExtractionResult,
  RecitationStyle,
  Scripture,
  Shloka,
  VoiceProfile,
} from './src/types/shloka';
import {
  parseRawTextIntoDraftVerses,
  splitVerseLines,
  validateUploadFile,
} from './src/utils/sanskrit';
import { ModularAudioRouter } from './server/audioProvider';
import {
  analyzeShlokaWordsWithGemini,
  askSanskritTeacher,
  assessPronunciationAttempt,
  extractVersesWithGemini,
  formatGeminiError,
  transcribeAudioWithGemini,
} from './server/gemini';
import { ScriptureStore } from './server/store';

const PORT = Number(process.env.PORT) || 3000;
const app = express();
const store = new ScriptureStore();
const audioRouter = new ModularAudioRouter();

app.set('trust proxy', 1);
app.use(express.json({ limit: '12mb' }));

// Simple per-IP sliding-window rate limiter for AI endpoints.
const aiHits = new Map<string, number[]>();
function rateLimitAi(req: express.Request, res: express.Response, next: express.NextFunction) {
  const key = req.ip || 'local';
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = 35;
  const timestamps = (aiHits.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    res.status(429).json({
      error: 'Too many requests in a short window. Please pause briefly and try again.',
    });
    return;
  }
  timestamps.push(now);
  aiHits.set(key, timestamps);
  next();
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024,
  },
});

function isSafeHttpUrl(url: string | undefined): boolean {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// --- Core State & Scripture CRUD ---

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'shloka-vaani',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.get('/api/state', (_req, res) => {
  res.json(store.getState());
});

app.get('/api/scriptures', (_req, res) => {
  res.json({ scriptures: store.getState().scriptures });
});

app.post('/api/scriptures', (req, res) => {
  const body = req.body as {
    title?: string;
    sanskritTitle?: string;
    category?: string;
    description?: string;
    fileName?: string;
    fileFormat?: string;
    drafts?: Array<{
      chapterNumber?: number;
      verseNumber?: string;
      originalText?: string;
      transliteration?: string;
      translation?: string;
    }>;
  };

  const title = body.title?.trim();
  if (!title) {
    res.status(400).json({ error: 'Scripture title is required.' });
    return;
  }

  const drafts = (body.drafts ?? []).filter(
    (d) => typeof d.originalText === 'string' && d.originalText.trim().length > 0
  );
  if (drafts.length === 0) {
    res.status(400).json({ error: 'At least one non-empty shloka verse is required.' });
    return;
  }

  const now = new Date().toISOString();
  const scriptureId = `scr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const chapterMap = new Map<number, { id: string; scriptureId: string; chapterNumber: number; title: string }>();
  const shlokas: Shloka[] = drafts.map((d, idx) => {
    const chNum = Number.isInteger(d.chapterNumber) && (d.chapterNumber as number) >= 0
      ? (d.chapterNumber as number)
      : 1;
    let chapter = chapterMap.get(chNum);
    if (!chapter) {
      chapter = {
        id: `${scriptureId}-ch-${chNum}`,
        scriptureId,
        chapterNumber: chNum,
        title: `Chapter ${chNum}`,
      };
      chapterMap.set(chNum, chapter);
    }

    const originalText = (d.originalText ?? '').trim();
    const transliteration = (d.transliteration ?? '').trim();
    return {
      id: `${scriptureId}-sh-${idx + 1}`,
      scriptureId,
      chapterId: chapter.id,
      chapterNumber: chNum,
      verseNumber: (d.verseNumber ?? String(idx + 1)).trim() || String(idx + 1),
      originalText,
      lines: splitVerseLines(originalText),
      transliteration,
      transliterationLines: splitVerseLines(transliteration),
      translation: (d.translation ?? '').trim() || 'Translation pending review.',
      translationSource: 'User-imported scripture (reviewed prior to saving)',
      commentaries: [
        {
          id: 'literal-grammar',
          sourceName: 'Literal Verse Text',
          tradition: 'Imported Scripture',
          text: 'No external commentary has been attached to this uploaded verse yet.',
          attributionNote: 'Added via user upload and text review.',
        },
      ],
      wordBreakdowns: [],
      verificationStatus: 'verified',
      updatedAt: now,
    };
  });

  const newScripture: Scripture = {
    id: scriptureId,
    title,
    sanskritTitle: body.sanskritTitle?.trim() || undefined,
    language: 'Sanskrit',
    category: body.category?.trim() || 'Uploaded Scripture',
    description:
      body.description?.trim() ||
      `Imported from ${body.fileName ?? 'document'} and reviewed by the reader.`,
    fileName: body.fileName,
    fileFormat: body.fileFormat,
    processingStatus: 'ready',
    isSeeded: false,
    createdAt: now,
    updatedAt: now,
    chapters: Array.from(chapterMap.values()).sort((a, b) => a.chapterNumber - b.chapterNumber),
    shlokas,
  };

  const saved = store.addScripture(newScripture);
  res.status(201).json({ scripture: saved, state: store.getState() });
});

app.patch('/api/scriptures/:id', (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    res.status(400).json({ error: 'A valid non-empty title is required.' });
    return;
  }
  const updated = store.renameScripture(req.params.id, title);
  if (!updated) {
    res.status(404).json({ error: 'Scripture not found.' });
    return;
  }
  res.json({ scripture: updated, state: store.getState() });
});

app.delete('/api/scriptures/:id', (req, res) => {
  const ok = store.deleteScripture(req.params.id);
  if (!ok) {
    res.status(404).json({ error: 'Scripture not found.' });
    return;
  }
  res.json({ ok: true, state: store.getState() });
});

// --- Document Upload & Extraction Pipeline ---

app.post('/api/scriptures/extract', rateLimitAi, upload.single('file'), async (req, res) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'Please select a document or image file to upload.' });
    return;
  }

  const check = validateUploadFile({
    name: file.originalname,
    size: file.size,
    type: file.mimetype,
  });

  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }

  const ext = check.extension;

  try {
    // 1. Plain UTF-8 text files
    if (ext === 'txt') {
      const rawText = file.buffer.toString('utf-8').trim();
      if (!rawText) {
        const failed: ExtractionResult = {
          fileName: file.originalname,
          fileFormat: ext.toUpperCase(),
          method: 'utf8_text',
          rawText: '',
          drafts: [],
          warnings: [],
          processingStatus: 'failed',
          error: 'No readable text was found inside the uploaded TXT file.',
        };
        res.status(422).json(failed);
        return;
      }
      const parsed = parseRawTextIntoDraftVerses(rawText);
      const result: ExtractionResult = {
        fileName: file.originalname,
        fileFormat: 'TXT',
        method: 'utf8_text',
        rawText,
        drafts: parsed.map((d, i) => ({
          id: `txt-${Date.now()}-${i}`,
          ...d,
          transliteration: '',
          translation: '',
        })),
        warnings: [
          'Text imported directly from UTF-8 file. Review verse boundaries, diacritics, and translations before saving.',
        ],
        processingStatus: 'reviewing',
      };
      res.json(result);
      return;
    }

    // 2. DOCX files via mammoth
    if (ext === 'docx') {
      const extracted = await mammoth.extractRawText({ buffer: file.buffer });
      const rawText = extracted.value.trim();
      if (!rawText) {
        const failed: ExtractionResult = {
          fileName: file.originalname,
          fileFormat: 'DOCX',
          method: 'docx_mammoth',
          rawText: '',
          drafts: [],
          warnings: [],
          processingStatus: 'failed',
          error:
            'No selectable text could be extracted from this DOCX file (it may contain only scanned images). Try uploading page images instead.',
        };
        res.status(422).json(failed);
        return;
      }
      const parsed = parseRawTextIntoDraftVerses(rawText);
      const result: ExtractionResult = {
        fileName: file.originalname,
        fileFormat: 'DOCX',
        method: 'docx_mammoth',
        rawText,
        drafts: parsed.map((d, i) => ({
          id: `docx-${Date.now()}-${i}`,
          ...d,
          transliteration: '',
          translation: '',
        })),
        warnings: [
          ...extracted.messages.map((m) => m.message).slice(0, 3),
          'DOCX text extracted via Mammoth. Verify Devanagari conjuncts and verse boundaries before saving.',
        ],
        processingStatus: 'reviewing',
      };
      res.json(result);
      return;
    }

    // 3. Legacy .doc binary format
    if (ext === 'doc') {
      const failed: ExtractionResult = {
        fileName: file.originalname,
        fileFormat: 'DOC',
        method: 'docx_mammoth',
        rawText: '',
        drafts: [],
        warnings: [],
        processingStatus: 'failed',
        error:
          'Legacy binary .doc files require conversion to .docx or PDF before accurate Devanagari extraction. Please re-save as .docx or PDF and upload again.',
      };
      res.status(422).json(failed);
      return;
    }

    // 4. PDF & Images (JPG / PNG) via Gemini multimodal OCR
    const mimeMap: Record<string, string> = {
      pdf: 'application/pdf',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
    };
    const mimeType = mimeMap[ext];
    const ocr = await extractVersesWithGemini({
      buffer: file.buffer,
      mimeType,
      fileName: file.originalname,
    });

    if (ocr.drafts.length === 0 && !ocr.rawText.trim()) {
      const failed: ExtractionResult = {
        fileName: file.originalname,
        fileFormat: ext.toUpperCase(),
        method: 'gemini_multimodal_ocr',
        rawText: '',
        drafts: [],
        warnings: ocr.warnings,
        processingStatus: 'failed',
        error:
          'OCR could not detect legible Sanskrit verses on this document. Try a brighter, higher-resolution scan or upload plain text.',
      };
      res.status(422).json(failed);
      return;
    }

    const result: ExtractionResult = {
      fileName: file.originalname,
      fileFormat: ext.toUpperCase(),
      method: 'gemini_multimodal_ocr',
      rawText: ocr.rawText,
      drafts: ocr.drafts,
      warnings: [
        ...ocr.warnings,
        'OCR drafts must be carefully proofread against the original manuscript before saving as verified verses.',
      ],
      processingStatus: 'reviewing',
    };
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    const failed: ExtractionResult = {
      fileName: file.originalname,
      fileFormat: ext.toUpperCase(),
      method:
        ext === 'txt' ? 'utf8_text' : ext === 'docx' ? 'docx_mammoth' : 'gemini_multimodal_ocr',
      rawText: '',
      drafts: [],
      warnings: [],
      processingStatus: 'failed',
      error: formatted.message,
    };
    res.status(formatted.status).json(failed);
  }
});

// --- Shloka Edit & Word-by-Word Enrichment ---

app.patch('/api/shlokas/:id', (req, res) => {
  const body = req.body as Partial<Shloka>;
  if (body.verifiedRecordingUrl && !isSafeHttpUrl(body.verifiedRecordingUrl)) {
    res.status(400).json({ error: 'Verified recording URL must use http:// or https://.' });
    return;
  }

  const patch: Partial<Shloka> = {};
  if (typeof body.originalText === 'string') {
    patch.originalText = body.originalText.trim();
    patch.lines = splitVerseLines(patch.originalText);
  }
  if (typeof body.transliteration === 'string') {
    patch.transliteration = body.transliteration.trim();
    patch.transliterationLines = splitVerseLines(patch.transliteration);
  }
  if (typeof body.translation === 'string') {
    patch.translation = body.translation.trim();
  }
  if (typeof body.verifiedRecordingUrl === 'string') {
    patch.verifiedRecordingUrl = body.verifiedRecordingUrl.trim() || undefined;
  }
  if (
    body.verificationStatus === 'verified' ||
    body.verificationStatus === 'pending_review' ||
    body.verificationStatus === 'draft'
  ) {
    patch.verificationStatus = body.verificationStatus;
  }

  const updated = store.updateShloka(req.params.id, patch);
  if (!updated) {
    res.status(404).json({ error: 'Shloka not found.' });
    return;
  }
  res.json({ shloka: updated, state: store.getState() });
});

app.post('/api/shlokas/:id/analyze', rateLimitAi, async (req, res) => {
  const match = store.findShloka(req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Shloka not found.' });
    return;
  }

  try {
    const analysis = await analyzeShlokaWordsWithGemini(match.shloka);
    const updated = store.updateShloka(match.shloka.id, {
      transliteration: match.shloka.transliteration || analysis.transliteration,
      transliterationLines: match.shloka.transliteration
        ? match.shloka.transliterationLines
        : splitVerseLines(analysis.transliteration),
      translation:
        match.shloka.translation && match.shloka.translation !== 'Translation pending review.'
          ? match.shloka.translation
          : analysis.translation,
      pronunciationNote: match.shloka.pronunciationNote || analysis.pronunciationNote,
      wordBreakdowns: analysis.wordBreakdowns,
    });
    res.json({ shloka: updated, state: store.getState() });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// --- Bookmarks, Progress, Playback History, Settings ---

app.post('/api/bookmarks/toggle', (req, res) => {
  const shlokaId = typeof req.body?.shlokaId === 'string' ? req.body.shlokaId : '';
  if (!shlokaId || !store.findShloka(shlokaId)) {
    res.status(400).json({ error: 'Valid shlokaId is required.' });
    return;
  }
  const bookmarks = store.toggleBookmark(shlokaId);
  res.json({ bookmarks });
});

app.post('/api/progress', (req, res) => {
  const { shlokaId, status, playCount } = req.body ?? {};
  const match = typeof shlokaId === 'string' ? store.findShloka(shlokaId) : null;
  if (!match) {
    res.status(404).json({ error: 'Shloka not found.' });
    return;
  }
  const validStatus =
    status === 'studied' || status === 'practiced' || status === 'in_progress'
      ? status
      : 'in_progress';

  store.recordProgress({
    shlokaId: match.shloka.id,
    scriptureId: match.scripture.id,
    chapterId: match.shloka.chapterId,
    status: validStatus,
    playCount: typeof playCount === 'number' && playCount >= 0 ? playCount : 0,
  });
  res.json({ state: store.getState() });
});

app.post('/api/playback-history', (req, res) => {
  const { shlokaId, recitationStyle, rate, sourceKind } = req.body ?? {};
  const match = typeof shlokaId === 'string' ? store.findShloka(shlokaId) : null;
  if (!match) {
    res.status(404).json({ error: 'Shloka not found.' });
    return;
  }
  const playbackHistory = store.recordPlayback({
    shlokaId: match.shloka.id,
    scriptureTitle: match.scripture.title,
    verseLabel: `${match.shloka.chapterNumber}.${match.shloka.verseNumber}`,
    recitationStyle: (recitationStyle as RecitationStyle) || 'traditional_chant',
    rate: typeof rate === 'number' ? rate : 1,
    sourceKind: sourceKind || 'gemini_tts_synthesis',
  });
  res.json({ playbackHistory });
});

app.patch('/api/settings', (req, res) => {
  const body = req.body ?? {};
  const settings = store.updateSettings(body);
  res.json({ settings });
});

// --- AI Sanskrit Teacher ---

app.post('/api/teacher/chat', rateLimitAi, async (req, res) => {
  const { shlokaId, question, commentaryId, sessionKey } = req.body ?? {};
  const cleanQuestion = typeof question === 'string' ? question.trim() : '';
  if (!cleanQuestion) {
    res.status(400).json({ error: 'Please enter or speak a question.' });
    return;
  }
  const match = typeof shlokaId === 'string' ? store.findShloka(shlokaId) : null;
  if (!match) {
    res.status(404).json({ error: 'Active shloka could not be found.' });
    return;
  }

  const key = typeof sessionKey === 'string' && sessionKey ? sessionKey : match.scripture.id;
  const currentHistory = store.getState().conversations[key] ?? [];
  const selectedCommentary =
    match.shloka.commentaries.find((c) => c.id === commentaryId) ?? match.shloka.commentaries[0];

  try {
    const teacherResponse = await askSanskritTeacher({
      question: cleanQuestion,
      scripture: match.scripture,
      shloka: match.shloka,
      selectedCommentary,
      history: currentHistory,
      explanationDepth: store.getState().settings.explanationDepth,
    });

    const now = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: cleanQuestion,
      shlokaId: match.shloka.id,
      timestamp: now,
    };
    const teacherMsg: ChatMessage = {
      id: `msg-t-${Date.now() + 1}`,
      role: 'teacher',
      content: teacherResponse.reply,
      spokenText: teacherResponse.spokenText,
      sourceAttribution: teacherResponse.sourceAttribution,
      epistemicNote: teacherResponse.epistemicNote,
      command: teacherResponse.command,
      shlokaId: match.shloka.id,
      timestamp: new Date().toISOString(),
    };

    const messages = store.appendConversation(key, [userMsg, teacherMsg]);
    res.json({ teacherMessage: teacherMsg, messages });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.delete('/api/teacher/history', (req, res) => {
  const sessionKey = typeof req.query.sessionKey === 'string' ? req.query.sessionKey : '';
  if (sessionKey) {
    store.clearConversation(sessionKey);
  }
  res.json({ ok: true });
});

// --- Modular Voice & Pronunciation Engine ---

app.post('/api/audio/synthesize', rateLimitAi, async (req, res) => {
  const { text, languageHint, style, voice, shlokaId } = req.body ?? {};
  const cleanText = typeof text === 'string' ? text.trim() : '';
  if (!cleanText || cleanText.length > 2500) {
    res.status(400).json({ error: 'Text for synthesis must be between 1 and 2,500 characters.' });
    return;
  }

  const matchedShloka = typeof shlokaId === 'string' ? store.findShloka(shlokaId)?.shloka : undefined;
  const fullVerseRequested =
    matchedShloka &&
    languageHint === 'sa-IN' &&
    cleanText === matchedShloka.originalText.trim();

  try {
    const result = await audioRouter.generate({
      text: cleanText,
      languageHint: languageHint === 'en-US' ? 'en-US' : 'sa-IN',
      style: (style as RecitationStyle) || store.getState().settings.defaultRecitationStyle,
      voice: (voice as VoiceProfile) || store.getState().settings.defaultVoice,
      verifiedRecordingUrl: fullVerseRequested ? matchedShloka?.verifiedRecordingUrl : undefined,
    });
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/audio/transcribe', rateLimitAi, async (req, res) => {
  const { base64Audio, mimeType } = req.body ?? {};
  if (typeof base64Audio !== 'string' || !base64Audio) {
    res.status(400).json({ error: 'Audio payload is required.' });
    return;
  }
  try {
    const transcript = await transcribeAudioWithGemini({
      base64Audio,
      mimeType: typeof mimeType === 'string' ? mimeType : 'audio/webm',
    });
    res.json({ transcript });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/pronunciation/assess', rateLimitAi, async (req, res) => {
  const { base64Audio, mimeType, targetText, targetTransliteration, pronunciationNote } =
    req.body ?? {};
  if (typeof base64Audio !== 'string' || !base64Audio) {
    res.status(400).json({ error: 'Recorded audio is required for pronunciation practice.' });
    return;
  }
  if (typeof targetText !== 'string' || !targetText.trim()) {
    res.status(400).json({ error: 'Target Sanskrit phrase is required.' });
    return;
  }

  try {
    const assessment = await assessPronunciationAttempt({
      base64Audio,
      mimeType: typeof mimeType === 'string' ? mimeType : 'audio/webm',
      targetText,
      targetTransliteration: typeof targetTransliteration === 'string' ? targetTransliteration : '',
      pronunciationNote: typeof pronunciationNote === 'string' ? pronunciationNote : undefined,
    });
    res.json(assessment);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Global error handler (including multer file size errors)
app.use(
  (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
);

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const srcAssets = path.resolve(process.cwd(), 'src/assets');
    if (fs.existsSync(srcAssets)) {
      app.use('/src/assets', express.static(srcAssets));
    }
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Shloka Vaani running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
