import {
  AlertCircle,
  Loader2,
  Mic,
  Play,
  Square,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import type { Scripture, Shloka } from '../types/shloka';
import { formatVerseReference } from '../utils/sanskrit';

interface PracticeViewProps {
  scriptures: Scripture[];
  scripture: Scripture;
  shloka: Shloka;
  onSelectShloka: (scriptureId: string, shlokaId: string) => void;
  onPlayTarget: (text: string, label: string, slow: boolean) => void;
  onMarkPracticed: () => void;
}

export function PracticeView({
  scriptures,
  scripture,
  shloka,
  onSelectShloka,
  onPlayTarget,
  onMarkPracticed,
}: PracticeViewProps) {
  const [targetKind, setTargetKind] = useState<'full' | 'line' | 'word'>('line');
  const [targetIndex, setTargetIndex] = useState(0);
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [assessing, setAssessing] = useState(false);
  const [feedback, setFeedback] = useState<{
    transcript: string;
    summary: string;
    focusAreas: string[];
    disclaimer: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setTargetIndex(0);
    setFeedback(null);
    setError(null);
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
      setRecordedBlob(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shloka.id]);

  const activeWord = shloka.wordBreakdowns[targetIndex];
  const targetText =
    targetKind === 'full'
      ? shloka.originalText
      : targetKind === 'word' && activeWord
      ? activeWord.sanskritWord
      : shloka.lines[targetIndex] ?? shloka.lines[0] ?? shloka.originalText;

  const targetTranslit =
    targetKind === 'full'
      ? shloka.transliteration
      : targetKind === 'word' && activeWord
      ? activeWord.transliteration
      : shloka.transliterationLines[targetIndex] ?? '';

  const targetGuide =
    targetKind === 'word' && activeWord
      ? activeWord.pronunciationGuide
      : shloka.pronunciationNote ?? 'Focus on clear vowel length, dental vs. retroflex placement, and natural pauses.';

  const startRecording = async () => {
    setError(null);
    setFeedback(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone recording is not available in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedBlob(blob);
        setRecordedUrl(URL.createObjectURL(blob));
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      setError(
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone access was denied. Enable microphone permission to record your recitation.'
          : 'Could not start recording.'
      );
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  const handleAnalyze = async () => {
    if (!recordedBlob) return;
    setError(null);
    setAssessing(true);
    try {
      const base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const s = String(reader.result || '');
          const idx = s.indexOf(',');
          resolve(idx >= 0 ? s.slice(idx + 1) : s);
        };
        reader.onerror = () => reject(new Error('Could not read audio file.'));
        reader.readAsDataURL(recordedBlob);
      });
      const res = await api.assessPronunciation({
        base64Audio,
        mimeType: 'audio/webm',
        targetText,
        targetTransliteration: targetTranslit,
        pronunciationNote: targetGuide,
      });
      setFeedback(res);
      onMarkPracticed();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to analyze your recording right now.'
      );
    } finally {
      setAssessing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-parchment-border pb-5 dark:border-dark-border sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-4xl font-semibold text-ink dark:text-parchment-text">
            Pronunciation Practice
          </h1>
          <p className="mt-1.5 text-sm text-sepia dark:text-sand-muted">
            Listen slowly, focus on individual lines or words, record your own voice, and compare
            with honest articulation notes.
          </p>
        </div>

        <label className="text-xs text-sepia dark:text-sand-muted">
          <span className="sr-only">Choose verse to practice</span>
          <select
            value={`${scripture.id}::${shloka.id}`}
            onChange={(e) => {
              const [scrId, shId] = e.target.value.split('::');
              onSelectShloka(scrId, shId);
            }}
            className="cursor-pointer rounded-md border border-parchment-border bg-paper px-3 py-2 text-xs font-medium text-ink dark:border-dark-border dark:bg-espresso dark:text-parchment-text"
          >
            {scriptures.flatMap((s) =>
              s.shlokas.map((sh) => (
                <option key={sh.id} value={`${s.id}::${sh.id}`}>
                  {formatVerseReference(s.title, sh)}
                </option>
              ))
            )}
          </select>
        </label>
      </div>

      {/* Honesty Notice */}
      <div className="rounded-md border border-saffron/30 bg-saffron/5 px-4 py-3 text-xs leading-relaxed text-ink dark:border-amber-soft/30 dark:bg-amber-soft/10 dark:text-parchment-text">
        Assessment integrity notice: Automated feedback in this studio is{' '}
        <strong>approximate ASR-assisted guidance</strong>, not a validated acoustic or phonetic
        score. Always listen critically to the reference audio and consult a qualified Sanskrit
        teacher for traditional pronunciation mastery.
      </div>

      {/* Practice Mode Selector */}
      <div className="flex flex-wrap items-center gap-3">
        <div
          role="tablist"
          aria-label="Practice scope"
          className="inline-flex rounded-md border border-parchment-border bg-vellum/60 p-1 dark:border-dark-border dark:bg-walnut"
        >
          {(
            [
              { id: 'line', label: 'By Line' },
              { id: 'word', label: 'By Word' },
              { id: 'full', label: 'Full Shloka' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={targetKind === tab.id}
              onClick={() => {
                setTargetKind(tab.id);
                setTargetIndex(0);
                setFeedback(null);
              }}
              className={`fade-settle cursor-pointer rounded px-3.5 py-1.5 text-xs font-semibold ${
                targetKind === tab.id
                  ? 'bg-paper text-maroon shadow-sm dark:bg-espresso dark:text-gold-soft'
                  : 'text-sepia hover:text-ink dark:text-sand-muted'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {targetKind === 'line' && (
          <div className="flex flex-wrap gap-1.5">
            {shloka.lines.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setTargetIndex(i);
                  setFeedback(null);
                }}
                className={`cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium tabular-nums ${
                  targetIndex === i
                    ? 'border-maroon/45 bg-maroon/10 text-maroon dark:border-gold-soft/45 dark:text-gold-soft'
                    : 'border-parchment-border bg-paper text-sepia dark:border-dark-border dark:bg-espresso dark:text-sand-muted'
                }`}
              >
                Line {i + 1}
              </button>
            ))}
          </div>
        )}

        {targetKind === 'word' && shloka.wordBreakdowns.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {shloka.wordBreakdowns.map((w, i) => (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  setTargetIndex(i);
                  setFeedback(null);
                }}
                className={`font-devanagari cursor-pointer rounded-md border px-3 py-1 text-sm ${
                  targetIndex === i
                    ? 'border-maroon/45 bg-maroon/10 text-maroon dark:border-gold-soft/45 dark:text-gold-soft'
                    : 'border-parchment-border bg-paper text-ink dark:border-dark-border dark:bg-espresso dark:text-parchment-text'
                }`}
              >
                {w.sanskritWord}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Practice Stage */}
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="rounded-lg border border-parchment-border bg-paper p-7 dark:border-dark-border dark:bg-espresso lg:col-span-7">
          <p className="text-xs text-sepia dark:text-sand-muted">
            Target Phrase · {formatVerseReference(scripture.title, shloka)}
          </p>

          <p className="font-devanagari mt-5 whitespace-pre-line text-3xl font-medium text-ink dark:text-parchment-text sm:text-4xl sm:leading-[1.6]">
            {targetText}
          </p>

          {targetTranslit && (
            <p className="mt-2 whitespace-pre-line text-base italic text-sepia dark:text-sand-muted">
              {targetTranslit}
            </p>
          )}

          <div className="mt-6 border-t border-parchment-border pt-4 dark:border-dark-border">
            <h2 className="text-xs font-semibold text-ink dark:text-parchment-text">
              Articulation Guidance
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-sepia dark:text-sand-muted">
              {targetGuide}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onPlayTarget(targetText, `${shloka.verseNumber} reference`, false)}
              className="fade-settle inline-flex cursor-pointer items-center gap-2 rounded-md bg-maroon px-4 py-2.5 text-xs font-semibold text-ivory hover:bg-maroon-hover dark:bg-crimson-soft dark:text-obsidian"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Play Reference
            </button>

            <button
              type="button"
              onClick={() => onPlayTarget(targetText, `${shloka.verseNumber} slow reference`, true)}
              className="fade-settle inline-flex cursor-pointer items-center gap-2 rounded-md border border-parchment-border bg-ivory px-4 py-2.5 text-xs font-medium text-ink hover:border-maroon/40 dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              Play Slowly (0.65×)
            </button>
          </div>
        </div>

        {/* Recording & Comparison Card */}
        <div className="flex flex-col justify-between gap-5 rounded-lg border border-parchment-border bg-paper p-7 dark:border-dark-border dark:bg-espresso lg:col-span-5">
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
              Record Your Voice
            </h2>
            <p className="text-sm text-sepia dark:text-sand-muted">
              Record yourself chanting the target phrase, play it back beside the reference audio,
              and optionally request approximate ASR-assisted notes.
            </p>

            <div className="flex flex-wrap gap-3">
              {!recording ? (
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  className="fade-settle inline-flex cursor-pointer items-center gap-2 rounded-md bg-maroon px-4 py-2.5 text-xs font-semibold text-ivory hover:bg-maroon-hover dark:bg-crimson-soft dark:text-obsidian"
                >
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  Start Recording
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="fade-settle inline-flex cursor-pointer items-center gap-2 rounded-md border border-maroon bg-maroon/10 px-4 py-2.5 text-xs font-semibold text-maroon dark:border-crimson-soft dark:text-crimson-soft"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Stop Recording
                </button>
              )}
            </div>

            {recordedUrl && (
              <div className="space-y-3 border-t border-parchment-border pt-4 dark:border-dark-border">
                <p className="text-xs font-medium text-ink dark:text-parchment-text">
                  Your Recording
                </p>
                <audio controls src={recordedUrl} className="w-full" />
                <button
                  type="button"
                  disabled={assessing}
                  onClick={() => void handleAnalyze()}
                  className="fade-settle inline-flex cursor-pointer items-center gap-2 rounded-md border border-maroon/40 px-4 py-2 text-xs font-semibold text-maroon hover:bg-maroon/5 disabled:opacity-60 dark:border-gold-soft/45 dark:text-gold-soft"
                >
                  {assessing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Get Approximate Feedback
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-maroon/30 bg-maroon/5 p-3 text-xs text-maroon dark:border-crimson-soft/40 dark:text-crimson-soft"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {feedback && (
            <div className="space-y-2.5 border-t border-parchment-border pt-4 text-sm dark:border-dark-border">
              <p className="text-xs font-semibold text-saffron dark:text-amber-soft">
                Approximate ASR-Assisted Notes
              </p>
              <p className="text-xs text-sepia dark:text-sand-muted">
                Heard transcript: <span className="text-ink dark:text-parchment-text">{feedback.transcript || '—'}</span>
              </p>
              <p className="leading-relaxed text-ink dark:text-parchment-text">
                {feedback.summary}
              </p>
              {feedback.focusAreas.length > 0 && (
                <ul className="list-disc space-y-1 pl-4 text-xs text-sepia dark:text-sand-muted">
                  {feedback.focusAreas.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              )}
              <p className="text-[11px] italic text-sepia dark:text-sand-muted">
                {feedback.disclaimer}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
