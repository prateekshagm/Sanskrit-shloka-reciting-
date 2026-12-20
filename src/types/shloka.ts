export type VerificationStatus = 'verified' | 'pending_review' | 'draft';

export type ProcessingStatus =
  | 'uploading'
  | 'processing'
  | 'extracting'
  | 'reviewing'
  | 'ready'
  | 'failed';

export type RecitationStyle = 'traditional_chant' | 'clear_reading' | 'slow_learning';

export type VoiceProfile = 'Charon' | 'Kore' | 'Puck' | 'Fenrir' | 'Zephyr';

export type AudioSourceKind =
  | 'verified_recording'
  | 'gemini_tts_synthesis'
  | 'browser_fallback'
  | 'unavailable';

export interface WordBreakdown {
  id: string;
  sanskritWord: string;
  transliteration: string;
  meaning: string;
  pronunciationGuide: string;
  grammaticalNotes?: string;
  contextualMeaning: string;
  certainty: 'verified' | 'uncertain';
}

export interface CommentarySource {
  id: string;
  sourceName: string;
  tradition: string;
  text: string;
  attributionNote: string;
}

export interface Shloka {
  id: string;
  scriptureId: string;
  chapterId: string;
  chapterNumber: number;
  verseNumber: string;
  originalText: string;
  lines: string[];
  transliteration: string;
  transliterationLines: string[];
  translation: string;
  translationSource: string;
  commentaries: CommentarySource[];
  wordBreakdowns: WordBreakdown[];
  meter?: string;
  verificationStatus: VerificationStatus;
  verifiedRecordingUrl?: string;
  pronunciationNote?: string;
  updatedAt: string;
}

export interface Chapter {
  id: string;
  scriptureId: string;
  chapterNumber: number;
  title: string;
  sanskritTitle?: string;
}

export interface Scripture {
  id: string;
  title: string;
  sanskritTitle?: string;
  language: string;
  category: string;
  description: string;
  fileName?: string;
  fileFormat?: string;
  processingStatus: ProcessingStatus;
  processingError?: string;
  isSeeded?: boolean;
  createdAt: string;
  updatedAt: string;
  chapters: Chapter[];
  shlokas: Shloka[];
}

export interface LearningProgressItem {
  shlokaId: string;
  scriptureId: string;
  chapterId: string;
  status: 'in_progress' | 'studied' | 'practiced';
  lastStudiedAt: string;
  playCount: number;
}

export interface PlaybackHistoryItem {
  id: string;
  shlokaId: string;
  scriptureTitle: string;
  verseLabel: string;
  recitationStyle: RecitationStyle;
  rate: number;
  sourceKind: AudioSourceKind;
  playedAt: string;
}

export type TeacherCommandAction =
  | { type: 'none' }
  | { type: 'play'; style?: RecitationStyle; rate?: number }
  | { type: 'play_slow' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'replay' }
  | { type: 'repeat_line'; lineIndex: number }
  | { type: 'explain_word'; wordIndex: number }
  | { type: 'next_shloka' }
  | { type: 'prev_shloka' }
  | { type: 'open_pronunciation' };

export interface ChatMessage {
  id: string;
  role: 'user' | 'teacher';
  content: string;
  spokenText?: string;
  sourceAttribution?: string;
  epistemicNote?: string;
  command?: TeacherCommandAction;
  shlokaId?: string;
  timestamp: string;
}

export interface UserSettings {
  theme: 'light' | 'dark';
  defaultVoice: VoiceProfile;
  defaultRecitationStyle: RecitationStyle;
  defaultCommentaryId: string;
  explanationDepth: 'concise' | 'detailed' | 'scholarly';
  showTransliteration: boolean;
  showWordMeaningsInline: boolean;
  autoReadTeacherReplies: boolean;
}

export interface ExtractedVerseDraft {
  id: string;
  chapterNumber: number;
  verseNumber: string;
  originalText: string;
  transliteration: string;
  translation: string;
  confidence: 'high' | 'medium' | 'low';
  notes: string;
}

export interface ExtractionResult {
  fileName: string;
  fileFormat: string;
  method: 'gemini_multimodal_ocr' | 'docx_mammoth' | 'utf8_text';
  rawText: string;
  drafts: ExtractedVerseDraft[];
  warnings: string[];
  processingStatus: 'reviewing' | 'failed';
  error?: string;
}

export interface AppStatePayload {
  scriptures: Scripture[];
  bookmarks: string[];
  progress: LearningProgressItem[];
  playbackHistory: PlaybackHistoryItem[];
  conversations: Record<string, ChatMessage[]>;
  recentShlokaIds: string[];
  recentScriptureIds: string[];
  settings: UserSettings;
  lastActive: {
    scriptureId: string;
    shlokaId: string;
  };
  audioProviderInfo: {
    activeProvider: string;
    supportsSanskritTts: boolean;
    supportsTranscription: boolean;
    honestyNotice: string;
  };
}
