import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ListMusic,
  Loader2,
  MessageSquare,
  Mic,
  Pause,
  Pencil,
  Play,
  Repeat,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  LearningProgressItem,
  Scripture,
  Shloka,
  UserSettings,
} from '../types/shloka';

interface ReaderViewProps {
  scriptures: Scripture[];
  scripture: Scripture;
  shloka: Shloka;
  isBookmarked: boolean;
  progressItem?: LearningProgressItem;
  settings: UserSettings;
  audio: {
    isLoading: boolean;
    isPlaying: boolean;
    isPaused: boolean;
    repeat: boolean;
    continuousChapter: boolean;
    rate: number;
    activeShlokaId: string | null;
    activeLineIndex: number | null;
    honestyLabel: string;
    error: string | null;
  };
  onSelectScripture: (scriptureId: string) => void;
  onSelectShloka: (shlokaId: string) => void;
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  onPlayFull: () => void;
  onPlaySlow: () => void;
  onPlayLineByLine: () => void;
  onPlayLine: (lineIndex: number) => void;
  onPlayWord: (wordText: string, transliteration: string) => void;
  onPauseResume: () => void;
  onReplay: () => void;
  onToggleRepeat: () => void;
  onToggleContinuous: () => void;
  onToggleBookmark: () => void;
  onMarkStudied: () => void;
  onOpenTeacher: () => void;
  onOpenPractice: () => void;
  onSaveEdit: (patch: Partial<Shloka>) => Promise<void>;
  onAnalyzeWords: () => Promise<void>;
}

export function ReaderView({
  scriptures,
  scripture,
  shloka,
  isBookmarked,
  progressItem,
  settings,
  audio,
  onSelectScripture,
  onSelectShloka,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  onPlayFull,
  onPlaySlow,
  onPlayLineByLine,
  onPlayLine,
  onPlayWord,
  onPauseResume,
  onReplay,
  onToggleRepeat,
  onToggleContinuous,
  onToggleBookmark,
  onMarkStudied,
  onOpenTeacher,
  onOpenPractice,
  onSaveEdit,
  onAnalyzeWords,
}: ReaderViewProps) {
  const [selectedCommentaryId, setSelectedCommentaryId] = useState(
    shloka.commentaries[0]?.id ?? 'literal-grammar'
  );
  const [showEditPanel, setShowEditPanel] = useState(false);
  const [draftOriginal, setDraftOriginal] = useState(shloka.originalText);
  const [draftTranslit, setDraftTranslit] = useState(shloka.transliteration);
  const [draftTranslation, setDraftTranslation] = useState(shloka.translation);
  const [draftAudioUrl, setDraftAudioUrl] = useState(shloka.verifiedRecordingUrl ?? '');
  const [savingEdit, setSavingEdit] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [readerError, setReaderError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedCommentaryId(
      shloka.commentaries.find((c) => c.id === settings.defaultCommentaryId)?.id ??
        shloka.commentaries[0]?.id ??
        'literal-grammar'
    );
    setDraftOriginal(shloka.originalText);
    setDraftTranslit(shloka.transliteration);
    setDraftTranslation(shloka.translation);
    setDraftAudioUrl(shloka.verifiedRecordingUrl ?? '');
    setShowEditPanel(false);
    setReaderError(null);
  }, [shloka, settings.defaultCommentaryId]);

  const activeCommentary =
    shloka.commentaries.find((c) => c.id === selectedCommentaryId) ?? shloka.commentaries[0];
  const isCurrentVerseAudio = audio.activeShlokaId === shloka.id;
  const isStudied = progressItem?.status === 'studied' || progressItem?.status === 'practiced';

  const handleSaveVerse = async () => {
    setReaderError(null);
    setSavingEdit(true);
    try {
      await onSaveEdit({
        originalText: draftOriginal,
        transliteration: draftTranslit,
        translation: draftTranslation,
        verifiedRecordingUrl: draftAudioUrl.trim() || undefined,
        verificationStatus: 'verified',
      });
      setShowEditPanel(false);
    } catch (err) {
      setReaderError(err instanceof Error ? err.message : 'Unable to save verse updates.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRunAnalysis = async () => {
    setReaderError(null);
    setAnalyzing(true);
    try {
      await onAnalyzeWords();
    } catch (err) {
      setReaderError(err instanceof Error ? err.message : 'Could not analyze word breakdown.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-10">
      {/* Top Selection Strip */}
      <div className="flex flex-col gap-4 border-b border-parchment-border pb-5 dark:border-dark-border lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs text-sepia dark:text-sand-muted">
            <span className="sr-only">Select scripture</span>
            <select
              value={scripture.id}
              onChange={(e) => onSelectScripture(e.target.value)}
              className="cursor-pointer rounded-md border border-parchment-border bg-paper px-3 py-2 text-xs font-semibold text-ink dark:border-dark-border dark:bg-espresso dark:text-parchment-text"
            >
              {scriptures.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs text-sepia dark:text-sand-muted">
            <span className="sr-only">Select chapter and verse</span>
            <select
              value={shloka.id}
              onChange={(e) => onSelectShloka(e.target.value)}
              className="cursor-pointer rounded-md border border-parchment-border bg-paper px-3 py-2 text-xs font-medium text-ink tabular-nums dark:border-dark-border dark:bg-espresso dark:text-parchment-text"
            >
              {scripture.shlokas.map((item) => (
                <option key={item.id} value={item.id}>
                  Chapter {item.chapterNumber} · Verse {item.verseNumber}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!hasPrev}
            onClick={onPrev}
            aria-label="Previous shloka"
            className="fade-settle inline-flex h-9 cursor-pointer items-center gap-1 rounded-md border border-parchment-border bg-paper px-3 text-xs font-medium text-ink hover:bg-vellum disabled:cursor-not-allowed disabled:opacity-40 dark:border-dark-border dark:bg-espresso dark:text-parchment-text dark:hover:bg-walnut"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </button>

          <button
            type="button"
            disabled={!hasNext}
            onClick={onNext}
            aria-label="Next shloka"
            className="fade-settle inline-flex h-9 cursor-pointer items-center gap-1 rounded-md border border-parchment-border bg-paper px-3 text-xs font-medium text-ink hover:bg-vellum disabled:cursor-not-allowed disabled:opacity-40 dark:border-dark-border dark:bg-espresso dark:text-parchment-text dark:hover:bg-walnut"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleBookmark}
            aria-pressed={isBookmarked}
            className={`fade-settle inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium ${
              isBookmarked
                ? 'border-maroon/45 bg-maroon/8 text-maroon dark:border-gold-soft/45 dark:bg-gold-soft/12 dark:text-gold-soft'
                : 'border-parchment-border bg-paper text-ink hover:bg-vellum dark:border-dark-border dark:bg-espresso dark:text-parchment-text'
            }`}
          >
            <Bookmark
              className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            {isBookmarked ? 'Bookmarked' : 'Bookmark'}
          </button>

          <button
            type="button"
            onClick={onMarkStudied}
            className={`fade-settle inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium ${
              isStudied
                ? 'border-saffron/45 bg-saffron/10 text-saffron dark:border-amber-soft/45 dark:text-amber-soft'
                : 'border-parchment-border bg-paper text-ink hover:bg-vellum dark:border-dark-border dark:bg-espresso dark:text-parchment-text'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {isStudied ? 'Studied' : 'Mark Studied'}
          </button>

          <button
            type="button"
            onClick={() => setShowEditPanel((v) => !v)}
            className="fade-settle inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-parchment-border bg-paper px-3 text-xs font-medium text-sepia hover:text-ink dark:border-dark-border dark:bg-espresso dark:text-sand-muted"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </button>
        </div>
      </div>

      {/* Main Reading Folio */}
      <article className="mx-auto max-w-[820px] space-y-8">
        <div className="text-center">
          <p className="text-xs tracking-wide text-sepia dark:text-sand-muted">
            {scripture.title}
            {scripture.sanskritTitle ? ` (${scripture.sanskritTitle})` : ''} · Chapter{' '}
            {shloka.chapterNumber} · Verse {shloka.verseNumber}
            {shloka.meter ? ` · ${shloka.meter}` : ''}
          </p>
          <p className="mt-1 text-xs text-sepia dark:text-sand-muted">
            Status: {shloka.verificationStatus === 'verified' ? 'Verified Sanskrit text' : 'Pending review'}
            {shloka.verifiedRecordingUrl ? ' · Verified recording linked' : ' · Synthesized TTS audio'}
          </p>
        </div>

        {/* Original Sanskrit Lines — Clickable & Synchronized */}
        <div className="rounded-lg border border-parchment-border bg-paper px-6 py-9 text-center dark:border-dark-border dark:bg-espresso sm:px-10">
          <p className="mb-5 text-xs font-medium text-sepia dark:text-sand-muted">
            Original Sanskrit · Click any line to listen
          </p>

          <div className="space-y-2.5">
            {shloka.lines.map((line, index) => {
              const isHighlighted =
                isCurrentVerseAudio && audio.activeLineIndex === index;
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => onPlayLine(index)}
                  className={`fade-settle block w-full cursor-pointer rounded-md px-4 py-2 text-center transition-colors ${
                    isHighlighted
                      ? 'bg-saffron/14 text-maroon dark:bg-amber-soft/16 dark:text-gold-soft'
                      : 'text-ink hover:bg-vellum/60 dark:text-parchment-text dark:hover:bg-walnut/60'
                  }`}
                >
                  <span className="font-devanagari block text-2xl font-medium sm:text-[2rem] sm:leading-[1.65]">
                    {line}
                  </span>
                  {settings.showTransliteration && shloka.transliterationLines[index] && (
                    <span className="mt-0.5 block text-sm italic text-sepia dark:text-sand-muted">
                      {shloka.transliterationLines[index]}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Playback Controls Toolbar */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2 border-t border-parchment-border pt-6 dark:border-dark-border">
            <button
              type="button"
              onClick={() =>
                isCurrentVerseAudio && (audio.isPlaying || audio.isPaused)
                  ? onPauseResume()
                  : onPlayFull()
              }
              className="fade-settle inline-flex cursor-pointer items-center gap-2 rounded-md bg-maroon px-4 py-2 text-xs font-semibold text-ivory hover:bg-maroon-hover dark:bg-crimson-soft dark:text-obsidian"
            >
              {isCurrentVerseAudio && audio.isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isCurrentVerseAudio && audio.isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              {isCurrentVerseAudio && audio.isPlaying
                ? 'Pause'
                : isCurrentVerseAudio && audio.isPaused
                ? 'Resume'
                : 'Play Shloka'}
            </button>

            <button
              type="button"
              onClick={onPlaySlow}
              className="fade-settle cursor-pointer rounded-md border border-parchment-border bg-ivory px-3.5 py-2 text-xs font-medium text-ink hover:border-maroon/40 dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
            >
              Slow (0.65×)
            </button>

            <button
              type="button"
              onClick={onPlayLineByLine}
              className="fade-settle inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-parchment-border bg-ivory px-3.5 py-2 text-xs font-medium text-ink hover:border-maroon/40 dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
            >
              <ListMusic className="h-3.5 w-3.5" aria-hidden="true" />
              Line by Line
            </button>

            <button
              type="button"
              onClick={onReplay}
              className="fade-settle inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-parchment-border bg-ivory px-3 py-2 text-xs font-medium text-sepia hover:text-ink dark:border-dark-border dark:bg-walnut dark:text-sand-muted"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Replay
            </button>

            <button
              type="button"
              aria-pressed={audio.repeat}
              onClick={onToggleRepeat}
              className={`fade-settle inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium ${
                audio.repeat
                  ? 'border-maroon/45 bg-maroon/10 text-maroon dark:border-gold-soft/45 dark:text-gold-soft'
                  : 'border-parchment-border bg-ivory text-sepia hover:text-ink dark:border-dark-border dark:bg-walnut dark:text-sand-muted'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              Repeat
            </button>

            <button
              type="button"
              aria-pressed={audio.continuousChapter}
              onClick={onToggleContinuous}
              className={`fade-settle cursor-pointer rounded-md border px-3 py-2 text-xs font-medium ${
                audio.continuousChapter
                  ? 'border-maroon/45 bg-maroon/10 text-maroon dark:border-gold-soft/45 dark:text-gold-soft'
                  : 'border-parchment-border bg-ivory text-sepia hover:text-ink dark:border-dark-border dark:bg-walnut dark:text-sand-muted'
              }`}
            >
              Continuous
            </button>
          </div>

          {audio.honestyLabel && isCurrentVerseAudio && (
            <p className="mt-3 text-xs text-sepia dark:text-sand-muted">{audio.honestyLabel}</p>
          )}
          {audio.error && isCurrentVerseAudio && (
            <p role="alert" className="mt-2 text-xs text-maroon dark:text-crimson-soft">
              {audio.error}
            </p>
          )}
        </div>

        {/* Inline Edit / Verify Panel */}
        {showEditPanel && (
          <div className="space-y-4 rounded-lg border border-maroon/25 bg-vellum/45 p-5 dark:border-gold-soft/30 dark:bg-walnut/60">
            <h2 className="text-sm font-semibold text-ink dark:text-parchment-text">
              Edit & Verify Verse Details
            </h2>
            <label className="block">
              <span className="text-xs text-sepia dark:text-sand-muted">
                Original Sanskrit (Devanagari)
              </span>
              <textarea
                rows={4}
                value={draftOriginal}
                onChange={(e) => setDraftOriginal(e.target.value)}
                className="font-devanagari mt-1 w-full rounded-md border border-parchment-border bg-paper p-3 text-lg dark:border-dark-border dark:bg-espresso"
              />
            </label>
            <label className="block">
              <span className="text-xs text-sepia dark:text-sand-muted">
                Roman Transliteration (IAST)
              </span>
              <textarea
                rows={3}
                value={draftTranslit}
                onChange={(e) => setDraftTranslit(e.target.value)}
                className="mt-1 w-full rounded-md border border-parchment-border bg-paper p-3 text-sm italic dark:border-dark-border dark:bg-espresso"
              />
            </label>
            <label className="block">
              <span className="text-xs text-sepia dark:text-sand-muted">English Translation</span>
              <textarea
                rows={3}
                value={draftTranslation}
                onChange={(e) => setDraftTranslation(e.target.value)}
                className="mt-1 w-full rounded-md border border-parchment-border bg-paper p-3 text-sm dark:border-dark-border dark:bg-espresso"
              />
            </label>
            <label className="block">
              <span className="text-xs text-sepia dark:text-sand-muted">
                Verified Human Recording URL (optional, https://)
              </span>
              <input
                type="url"
                value={draftAudioUrl}
                onChange={(e) => setDraftAudioUrl(e.target.value)}
                placeholder="https://example.org/chant-bg-2-47.mp3"
                className="mt-1 w-full rounded-md border border-parchment-border bg-paper px-3 py-2 text-xs dark:border-dark-border dark:bg-espresso"
              />
            </label>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowEditPanel(false)}
                className="cursor-pointer rounded-md border border-parchment-border px-3.5 py-2 text-xs font-medium dark:border-dark-border"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => void handleSaveVerse()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-maroon px-4 py-2 text-xs font-semibold text-ivory dark:bg-crimson-soft dark:text-obsidian"
              >
                {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save & Mark Verified
              </button>
            </div>
          </div>
        )}

        {readerError && (
          <p role="alert" className="text-sm text-maroon dark:text-crimson-soft">
            {readerError}
          </p>
        )}

        {/* English Translation — Clearly Separated from Scripture */}
        <section className="space-y-2 border-b border-parchment-border pb-7 dark:border-dark-border">
          <h2 className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
            English Translation
          </h2>
          <p className="text-[16px] leading-relaxed text-ink dark:text-parchment-text">
            {shloka.translation}
          </p>
          <p className="text-xs text-sepia dark:text-sand-muted">
            Attribution: {shloka.translationSource}
          </p>
        </section>

        {/* Commentary Source Switcher */}
        {shloka.commentaries.length > 0 && (
          <section className="space-y-4 border-b border-parchment-border pb-7 dark:border-dark-border">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
                Commentary & Notes
              </h2>
              <div className="flex flex-wrap items-center gap-1 rounded-md border border-parchment-border bg-vellum/60 p-1 dark:border-dark-border dark:bg-walnut">
                {shloka.commentaries.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCommentaryId(c.id)}
                    className={`fade-settle cursor-pointer whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium ${
                      activeCommentary?.id === c.id
                        ? 'bg-paper text-maroon shadow-sm dark:bg-espresso dark:text-gold-soft'
                        : 'text-sepia hover:text-ink dark:text-sand-muted'
                    }`}
                  >
                    {c.sourceName}
                  </button>
                ))}
              </div>
            </div>

            {activeCommentary && (
              <div>
                <p className="text-[15px] leading-relaxed text-ink dark:text-parchment-text">
                  {activeCommentary.text}
                </p>
                <p className="mt-2 text-xs text-sepia dark:text-sand-muted">
                  {activeCommentary.tradition} · {activeCommentary.attributionNote}
                </p>
              </div>
            )}
          </section>
        )}

        {/* Word-by-Word Learning Breakdown */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
                Word-by-Word Breakdown
              </h2>
              <p className="mt-0.5 text-xs text-sepia dark:text-sand-muted">
                Click any word to listen individually. Uncertain grammatical notes are flagged
                explicitly.
              </p>
            </div>
            <button
              type="button"
              disabled={analyzing}
              onClick={() => void handleRunAnalysis()}
              className="fade-settle inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-parchment-border bg-paper px-3 py-2 text-xs font-medium text-ink hover:border-maroon/40 disabled:opacity-60 dark:border-dark-border dark:bg-espresso dark:text-parchment-text"
            >
              {analyzing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {shloka.wordBreakdowns.length > 0
                ? 'Refresh AI Draft Breakdown'
                : 'Generate AI Draft Breakdown'}
            </button>
          </div>

          {shloka.wordBreakdowns.length === 0 ? (
            <div className="rounded-lg border border-parchment-border bg-paper p-6 text-sm text-sepia dark:border-dark-border dark:bg-espresso dark:text-sand-muted">
              No word-by-word padaccheda has been attached to this verse yet. Click “Generate AI
              Draft Breakdown” above to create a draft for review.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-parchment-border bg-paper dark:border-dark-border dark:bg-espresso">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-parchment-border bg-vellum/45 text-xs text-sepia dark:border-dark-border dark:bg-walnut/50 dark:text-sand-muted">
                    <th className="px-4 py-3 font-semibold">Sanskrit</th>
                    <th className="px-4 py-3 font-semibold">Transliteration</th>
                    <th className="px-4 py-3 font-semibold">English Meaning</th>
                    <th className="px-4 py-3 font-semibold">Pronunciation & Grammar</th>
                    <th className="px-4 py-3 font-semibold text-right">Audio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-parchment-border dark:divide-dark-border">
                  {shloka.wordBreakdowns.map((word) => (
                    <tr
                      key={word.id}
                      className="fade-settle hover:bg-vellum/25 dark:hover:bg-walnut/25"
                    >
                      <td className="font-devanagari px-4 py-3.5 text-lg font-medium text-ink dark:text-parchment-text">
                        {word.sanskritWord}
                      </td>
                      <td className="px-4 py-3.5 italic text-sepia dark:text-sand-muted">
                        {word.transliteration}
                      </td>
                      <td className="px-4 py-3.5 text-ink dark:text-parchment-text">
                        <span className="font-medium">{word.meaning}</span>
                        {word.contextualMeaning && (
                          <span className="mt-0.5 block text-xs text-sepia dark:text-sand-muted">
                            {word.contextualMeaning}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-sepia dark:text-sand-muted">
                        <span className="block text-ink dark:text-parchment-text">
                          {word.pronunciationGuide}
                        </span>
                        {word.grammaticalNotes && (
                          <span className="mt-0.5 block">{word.grammaticalNotes}</span>
                        )}
                        {word.certainty === 'uncertain' && (
                          <span className="mt-0.5 block font-medium text-saffron dark:text-amber-soft">
                            Draft — verify with a grammar reference
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          aria-label={`Pronounce ${word.transliteration}`}
                          onClick={() => onPlayWord(word.sanskritWord, word.transliteration)}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-parchment-border text-maroon hover:bg-vellum dark:border-dark-border dark:text-gold-soft dark:hover:bg-walnut"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Next-Step Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-parchment-border pt-6 dark:border-dark-border">
          <button
            type="button"
            onClick={onOpenTeacher}
            className="fade-settle inline-flex cursor-pointer items-center gap-2 rounded-md bg-maroon px-4 py-2.5 text-xs font-semibold text-ivory hover:bg-maroon-hover dark:bg-crimson-soft dark:text-obsidian"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Ask AI Teacher About This Shloka
          </button>

          <button
            type="button"
            onClick={onOpenPractice}
            className="fade-settle inline-flex cursor-pointer items-center gap-2 rounded-md border border-parchment-border bg-paper px-4 py-2.5 text-xs font-semibold text-ink hover:border-maroon/40 dark:border-dark-border dark:bg-espresso dark:text-parchment-text"
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            Practice Pronunciation
          </button>
        </div>
      </article>
    </div>
  );
}
