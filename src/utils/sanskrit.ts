import type {
  Scripture,
  Shloka,
  TeacherCommandAction,
} from '../types/shloka';

const SUPPORTED_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'txt',
  'jpg',
  'jpeg',
  'png',
]);

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export function splitVerseLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function validateUploadFile(file: {
  name: string;
  size: number;
  type?: string;
}): { ok: boolean; error?: string; extension: string } {
  const parts = file.name.trim().split('.');
  const extension = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';

  if (!SUPPORTED_EXTENSIONS.has(extension)) {
    return {
      ok: false,
      extension,
      error: `Unsupported file type (.${extension || 'unknown'}). Upload PDF, DOC, DOCX, TXT, JPG, or PNG files.`,
    };
  }

  if (file.size <= 0) {
    return {
      ok: false,
      extension,
      error: 'The selected file is empty.',
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      extension,
      error: 'File exceeds the 15 MB upload limit.',
    };
  }

  return { ok: true, extension };
}

export function parseRawTextIntoDraftVerses(rawText: string): Array<{
  chapterNumber: number;
  verseNumber: string;
  originalText: string;
  confidence: 'high' | 'medium' | 'low';
  notes: string;
}> {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [];
  }

  // Prefer double-newline paragraph boundaries, otherwise double danda (॥) markers.
  let blocks = normalized
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length === 1 && normalized.includes('॥')) {
    const byDanda = normalized
      .split(/(?<=॥(?:\s*[०-९\d]+\s*॥)?)/)
      .map((b) => b.trim())
      .filter(Boolean);
    if (byDanda.length > 1) {
      blocks = byDanda;
    }
  }

  return blocks.map((block, index) => {
    const devanagariPresent = /[\u0900-\u097F]/.test(block);
    const numMatch = block.match(/॥\s*([0-9०-९]+(?:\.[0-9०-९]+)?)\s*॥/) ||
      block.match(/(?:Verse|Shloka|BG)\s*[:.]?\s*(\d+(?:\.\d+)?)/i);
    let verseNumber = String(index + 1);
    let chapterNumber = 1;

    if (numMatch?.[1]) {
      const latinNum = convertDevanagariDigits(numMatch[1]);
      if (latinNum.includes('.')) {
        const [ch, vs] = latinNum.split('.');
        chapterNumber = Number.parseInt(ch, 10) || 1;
        verseNumber = vs || String(index + 1);
      } else {
        verseNumber = latinNum;
      }
    }

    return {
      chapterNumber,
      verseNumber,
      originalText: block,
      confidence: devanagariPresent ? 'medium' : 'low',
      notes: devanagariPresent
        ? 'Extracted from text boundaries. Please verify diacritics, dandas, and verse numbers before saving.'
        : 'No Devanagari script detected in this block. Review carefully before marking as verified.',
    };
  });
}

export function convertDevanagariDigits(input: string): string {
  const map: Record<string, string> = {
    '०': '0',
    '१': '1',
    '२': '2',
    '३': '3',
    '४': '4',
    '५': '5',
    '६': '6',
    '७': '7',
    '८': '8',
    '९': '9',
  };
  return input.replace(/[०-९]/g, (ch) => map[ch] ?? ch);
}

const ORDINAL_MAP: Record<string, number> = {
  first: 0,
  '1st': 0,
  one: 0,
  second: 1,
  '2nd': 1,
  two: 1,
  third: 2,
  '3rd': 2,
  three: 2,
  fourth: 3,
  '4th': 3,
  four: 3,
  fifth: 4,
  '5th': 4,
  five: 4,
  sixth: 5,
  '6th': 5,
  six: 5,
  seventh: 6,
  '7th': 6,
  seven: 6,
  eighth: 7,
  '8th': 7,
  eight: 7,
};

export function detectVoiceCommand(input: string): TeacherCommandAction {
  const q = input.toLowerCase().trim();
  if (!q) return { type: 'none' };

  if (/\b(next shloka|next verse|go next|continue to next|move on)\b/.test(q)) {
    return { type: 'next_shloka' };
  }
  if (/\b(previous shloka|previous verse|prev shloka|go back|last verse)\b/.test(q)) {
    return { type: 'prev_shloka' };
  }
  if (/\b(pause|stop reading|stop playback|hold on)\b/.test(q)) {
    return { type: 'pause' };
  }
  if (/\b(resume|continue reading|keep reading)\b/.test(q)) {
    return { type: 'resume' };
  }
  if (/\b(read it slowly|read slowly|slower|slow playback|chant slowly|slow down)\b/.test(q)) {
    return { type: 'play_slow' };
  }

  const lineMatch = q.match(/\b(?:repeat|read|play)\s+(?:the\s+)?(first|second|third|fourth|1st|2nd|3rd|4th|\d+(?:st|nd|rd|th)?)\s+line\b/);
  if (lineMatch?.[1]) {
    const raw = lineMatch[1].replace(/(?:st|nd|rd|th)$/, '');
    const index =
      ORDINAL_MAP[lineMatch[1]] !== undefined
        ? ORDINAL_MAP[lineMatch[1]]
        : Number.parseInt(raw, 10) - 1;
    if (Number.isInteger(index) && index >= 0) {
      return { type: 'repeat_line', lineIndex: index };
    }
  }

  const wordMatch = q.match(/\b(?:explain|pronounce|meaning of)\s+(?:the\s+)?(first|second|third|fourth|fifth|sixth|seventh|eighth|1st|2nd|3rd|4th|5th|6th|7th|8th|\d+(?:st|nd|rd|th)?)\s+word\b/);
  if (wordMatch?.[1]) {
    const raw = wordMatch[1].replace(/(?:st|nd|rd|th)$/, '');
    const index =
      ORDINAL_MAP[wordMatch[1]] !== undefined
        ? ORDINAL_MAP[wordMatch[1]]
        : Number.parseInt(raw, 10) - 1;
    if (Number.isInteger(index) && index >= 0) {
      return { type: 'explain_word', wordIndex: index };
    }
  }

  if (/\b(repeat that|repeat|replay|say again|play again|once more)\b/.test(q)) {
    return { type: 'replay' };
  }
  if (/\b(read this shloka|read shloka|chant this|play shloka|read aloud|chant it)\b/.test(q)) {
    return { type: 'play', style: 'traditional_chant' };
  }
  if (/\b(practice pronunciation|pronunciation mode|record my voice)\b/.test(q)) {
    return { type: 'open_pronunciation' };
  }

  return { type: 'none' };
}

export function searchShlokas(
  scriptures: Scripture[],
  query: string
): Array<{ scripture: Scripture; shloka: Shloka }> {
  const term = query.trim().toLowerCase();
  const results: Array<{ scripture: Scripture; shloka: Shloka }> = [];

  for (const scripture of scriptures) {
    for (const shloka of scripture.shlokas) {
      if (!term) {
        results.push({ scripture, shloka });
        continue;
      }
      const haystack = [
        scripture.title,
        scripture.sanskritTitle ?? '',
        `${shloka.chapterNumber}.${shloka.verseNumber}`,
        shloka.originalText,
        shloka.transliteration,
        shloka.translation,
        ...shloka.wordBreakdowns.map(
          (w) => `${w.sanskritWord} ${w.transliteration} ${w.meaning}`
        ),
      ]
        .join(' ')
        .toLowerCase();

      if (haystack.includes(term)) {
        results.push({ scripture, shloka });
      }
    }
  }

  return results;
}

export function sanitizeUntrustedContext(text: string): string {
  // Prevent closing tags inside uploaded documents from escaping prompt data boundaries.
  return text.replace(/<\/?(?:scripture_data|user_upload|system|instruction)[^>]*>/gi, '[redacted-tag]');
}

export function formatVerseReference(scriptureTitle: string, shloka: Shloka): string {
  return `${scriptureTitle} ${shloka.chapterNumber}.${shloka.verseNumber}`;
}

export function formatRelativeTime(isoDate: string): string {
  const then = new Date(isoDate).getTime();
  if (Number.isNaN(then)) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(isoDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function computeProgressSummary(
  scriptures: Scripture[],
  studiedIds: string[]
): { totalShlokas: number; studiedCount: number; percentage: number } {
  const allIds = new Set<string>();
  for (const s of scriptures) {
    for (const sh of s.shlokas) {
      allIds.add(sh.id);
    }
  }
  const totalShlokas = allIds.size;
  const studiedCount = studiedIds.filter((id) => allIds.has(id)).length;
  const percentage =
    totalShlokas === 0 ? 0 : Math.round((studiedCount / totalShlokas) * 100);
  return { totalShlokas, studiedCount, percentage };
}
