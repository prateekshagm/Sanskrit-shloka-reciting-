import type {
  AppStatePayload,
  AudioSourceKind,
  ChatMessage,
  ExtractionResult,
  LearningProgressItem,
  PlaybackHistoryItem,
  RecitationStyle,
  Scripture,
  Shloka,
  UserSettings,
  VoiceProfile,
} from '../types/shloka';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (data as { error?: string; message?: string }).error ||
      (data as { error?: string; message?: string }).message ||
      `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  getState: () => requestJson<AppStatePayload>('/api/state'),

  getHealth: () =>
    requestJson<{ ok: boolean; geminiConfigured: boolean }>('/api/health'),

  extractDocument: async (file: File): Promise<ExtractionResult> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/scriptures/extract', {
      method: 'POST',
      body: formData,
    });
    const data = (await res.json()) as ExtractionResult;
    if (!res.ok && data.processingStatus !== 'failed') {
      throw new Error(data.error || `Upload failed (${res.status})`);
    }
    return data;
  },

  createScripture: (payload: {
    title: string;
    sanskritTitle?: string;
    category?: string;
    description?: string;
    fileName?: string;
    fileFormat?: string;
    drafts: Array<{
      chapterNumber: number;
      verseNumber: string;
      originalText: string;
      transliteration: string;
      translation: string;
    }>;
  }) =>
    requestJson<{ scripture: Scripture; state: AppStatePayload }>('/api/scriptures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  renameScripture: (id: string, title: string) =>
    requestJson<{ scripture: Scripture; state: AppStatePayload }>(`/api/scriptures/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    }),

  deleteScripture: (id: string) =>
    requestJson<{ ok: boolean; state: AppStatePayload }>(`/api/scriptures/${id}`, {
      method: 'DELETE',
    }),

  updateShloka: (id: string, patch: Partial<Shloka>) =>
    requestJson<{ shloka: Shloka; state: AppStatePayload }>(`/api/shlokas/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }),

  analyzeShloka: (id: string) =>
    requestJson<{ shloka: Shloka; state: AppStatePayload }>(`/api/shlokas/${id}/analyze`, {
      method: 'POST',
    }),

  toggleBookmark: (shlokaId: string) =>
    requestJson<{ bookmarks: string[] }>('/api/bookmarks/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shlokaId }),
    }),

  recordProgress: (payload: {
    shlokaId: string;
    status: LearningProgressItem['status'];
    playCount?: number;
  }) =>
    requestJson<{ state: AppStatePayload }>('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  recordPlaybackHistory: (payload: {
    shlokaId: string;
    recitationStyle: RecitationStyle;
    rate: number;
    sourceKind: AudioSourceKind;
  }) =>
    requestJson<{ playbackHistory: PlaybackHistoryItem[] }>('/api/playback-history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  updateSettings: (patch: Partial<UserSettings>) =>
    requestJson<{ settings: UserSettings }>('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }),

  askTeacher: (payload: {
    shlokaId: string;
    question: string;
    commentaryId?: string;
    sessionKey?: string;
  }) =>
    requestJson<{ teacherMessage: ChatMessage; messages: ChatMessage[] }>(
      '/api/teacher/chat',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    ),

  clearTeacherHistory: (sessionKey: string) =>
    requestJson<{ ok: boolean }>(
      `/api/teacher/history?sessionKey=${encodeURIComponent(sessionKey)}`,
      { method: 'DELETE' }
    ),

  synthesizeAudio: (payload: {
    text: string;
    languageHint: 'sa-IN' | 'en-US';
    style: RecitationStyle;
    voice: VoiceProfile;
    shlokaId?: string;
  }) =>
    requestJson<{
      sourceKind: AudioSourceKind;
      providerName: string;
      honestyLabel: string;
      mimeType: string;
      audioBase64?: string;
      audioUrl?: string;
      cached?: boolean;
      notice?: string;
    }>('/api/audio/synthesize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  transcribeAudio: (payload: { base64Audio: string; mimeType: string }) =>
    requestJson<{ transcript: string }>('/api/audio/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  assessPronunciation: (payload: {
    base64Audio: string;
    mimeType: string;
    targetText: string;
    targetTransliteration: string;
    pronunciationNote?: string;
  }) =>
    requestJson<{
      transcript: string;
      summary: string;
      focusAreas: string[];
      disclaimer: string;
    }>('/api/pronunciation/assess', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
};
