import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  Play,
  Send,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import type {
  ChatMessage,
  Scripture,
  Shloka,
  TeacherCommandAction,
} from '../types/shloka';
import { detectVoiceCommand, formatVerseReference } from '../utils/sanskrit';

const TEACHER_IMAGE = '/src/assets/images/teacher_study_sanctuary_1797743387972.jpg';

interface TeacherViewProps {
  scripture: Scripture;
  shloka: Shloka;
  messages: ChatMessage[];
  autoReadReplies: boolean;
  onMessagesChange: (sessionKey: string, nextMessages: ChatMessage[]) => void;
  onClearSession: (sessionKey: string) => Promise<void>;
  onExecuteCommand: (command: TeacherCommandAction, spokenText?: string) => void;
  onSpeakText: (text: string, label: string, lang: 'sa-IN' | 'en-US') => void;
  onToggleAutoRead: () => void;
}

const SUGGESTED_PROMPTS = [
  'Read this shloka',
  'Repeat the second line',
  'Explain every word',
  'Read it slowly',
  'Teach me how to pronounce the first word',
  'What is the meaning of this shloka?',
  'Next shloka',
];

export function TeacherView({
  scripture,
  shloka,
  messages,
  autoReadReplies,
  onMessagesChange,
  onClearSession,
  onExecuteCommand,
  onSpeakText,
  onToggleAutoRead,
}: TeacherViewProps) {
  const sessionKey = scripture.id;
  const [input, setInput] = useState('');
  const [commentaryId, setCommentaryId] = useState(
    shloka.commentaries[0]?.id ?? 'literal-grammar'
  );
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCommentaryId(shloka.commentaries[0]?.id ?? 'literal-grammar');
  }, [shloka.id, shloka.commentaries]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  const sendQuestion = async (rawQuestion: string) => {
    const clean = rawQuestion.trim();
    if (!clean || sending) return;
    setError(null);
    setInput('');

    // Execute pure playback navigation commands immediately without delaying for LLM turn.
    const immediateCmd = detectVoiceCommand(clean);
    if (
      immediateCmd.type === 'play' ||
      immediateCmd.type === 'play_slow' ||
      immediateCmd.type === 'pause' ||
      immediateCmd.type === 'resume' ||
      immediateCmd.type === 'replay' ||
      immediateCmd.type === 'repeat_line' ||
      immediateCmd.type === 'next_shloka' ||
      immediateCmd.type === 'prev_shloka' ||
      immediateCmd.type === 'open_pronunciation'
    ) {
      onExecuteCommand(immediateCmd);
      if (immediateCmd.type === 'pause' || immediateCmd.type === 'resume' || immediateCmd.type === 'open_pronunciation') {
        return;
      }
    }

    setSending(true);
    try {
      const res = await api.askTeacher({
        shlokaId: shloka.id,
        question: clean,
        commentaryId,
        sessionKey,
      });
      onMessagesChange(sessionKey, res.messages);

      if (immediateCmd.type === 'none' && res.teacherMessage.command?.type !== 'none') {
        onExecuteCommand(res.teacherMessage.command!);
      }
      if (autoReadReplies && immediateCmd.type === 'none' && res.teacherMessage.spokenText) {
        onSpeakText(res.teacherMessage.spokenText, 'Teacher explanation', 'en-US');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the AI Sanskrit teacher right now.'
      );
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceInput = async () => {
    setError(null);
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        'Microphone access is not supported in this browser. Type your question or voice command below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 200) return;
        setTranscribing(true);
        try {
          const base64Audio = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const str = String(reader.result || '');
              const idx = str.indexOf(',');
              resolve(idx >= 0 ? str.slice(idx + 1) : str);
            };
            reader.onerror = () => reject(new Error('Could not read recorded audio.'));
            reader.readAsDataURL(blob);
          });
          const { transcript } = await api.transcribeAudio({
            base64Audio,
            mimeType: 'audio/webm',
          });
          if (transcript.trim()) {
            await sendQuestion(transcript.trim());
          } else {
            setError('No clear speech was recognized. Please try speaking closer to the microphone.');
          }
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : 'Voice transcription failed. Check microphone or type your question.'
          );
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      setError(
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission was denied. Allow microphone access in your browser settings to speak commands.'
          : 'Could not start microphone recording.'
      );
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border-b border-parchment-border pb-5 dark:border-dark-border sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-4xl font-semibold text-ink dark:text-parchment-text">
            AI Sanskrit Teacher
          </h1>
          <p className="mt-1.5 text-sm text-sepia dark:text-sand-muted">
            Ask questions or speak commands grounded in{' '}
            <strong className="font-semibold text-ink dark:text-parchment-text">
              {formatVerseReference(scripture.title, shloka)}
            </strong>
            . Original text, literal sense, and interpretive commentary are kept clearly distinct.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-sepia dark:text-sand-muted">
            <input
              type="checkbox"
              checked={autoReadReplies}
              onChange={onToggleAutoRead}
              className="accent-maroon dark:accent-gold-soft"
            />
            Read replies aloud
          </label>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => void onClearSession(sessionKey)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-parchment-border px-3 py-1.5 text-xs text-sepia hover:text-maroon dark:border-dark-border dark:text-sand-muted"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Session
            </button>
          )}
        </div>
      </div>

      {/* Asymmetric Split Scholarly Study Desk */}
      <div className="grid items-start gap-8 lg:grid-cols-12">
        {/* Left Context Rail */}
        <aside className="space-y-5 lg:col-span-5">
          <div className="overflow-hidden rounded-lg border border-parchment-border bg-paper dark:border-dark-border dark:bg-espresso">
            <div className="aspect-[16/9] overflow-hidden bg-vellum dark:bg-walnut">
              <img
                src={TEACHER_IMAGE}
                alt="Overhead study desk with handmade cotton paper, maroon bookmark ribbon, and antique brass pen"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="p-5">
              <p className="text-xs text-sepia dark:text-sand-muted">
                Active Study Context · {formatVerseReference(scripture.title, shloka)}
              </p>

              <div className="mt-3 space-y-1.5 border-y border-parchment-border py-3.5 dark:border-dark-border">
                {shloka.lines.map((line, i) => (
                  <div key={i} className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="mr-2 font-mono text-[11px] text-sepia tabular-nums dark:text-sand-muted">
                        L{i + 1}
                      </span>
                      <span className="font-devanagari text-lg text-ink dark:text-parchment-text">
                        {line}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label={`Play line ${i + 1}`}
                      onClick={() => onExecuteCommand({ type: 'repeat_line', lineIndex: i })}
                      className="mt-1 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded text-maroon hover:bg-vellum dark:text-gold-soft dark:hover:bg-walnut"
                    >
                      <Play className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>

              <p className="mt-3 text-xs leading-relaxed text-sepia dark:text-sand-muted">
                {shloka.translation}
              </p>

              {shloka.commentaries.length > 0 && (
                <label className="mt-4 block">
                  <span className="text-[11px] font-medium text-sepia dark:text-sand-muted">
                    Preferred Commentary Source
                  </span>
                  <select
                    value={commentaryId}
                    onChange={(e) => setCommentaryId(e.target.value)}
                    className="mt-1 w-full cursor-pointer rounded-md border border-parchment-border bg-ivory px-3 py-2 text-xs text-ink dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
                  >
                    {shloka.commentaries.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.sourceName} ({c.tradition})
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>

        </aside>

        {/* Right Study Conversation Panel */}
        <section className="flex min-h-[540px] flex-col rounded-lg border border-parchment-border bg-paper dark:border-dark-border dark:bg-espresso lg:col-span-7">
          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            {messages.length === 0 ? (
              <div className="flex h-full min-h-[320px] flex-col justify-center gap-6">
                <div>
                  <p className="font-display text-3xl font-semibold text-ink dark:text-parchment-text">
                    Namaste. What would you like to study in this verse?
                  </p>
                  <p className="mt-2 max-w-lg text-sm leading-relaxed text-sepia dark:text-sand-muted">
                    Ask me to explain every word, clarify sandhi splits, repeat a single line
                    slowly, compare literal meaning with commentary, or move to the next shloka.
                    Tap the microphone to speak directly.
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-sepia dark:text-sand-muted">
                    Suggested Prompts & Voice Commands
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {SUGGESTED_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendQuestion(prompt)}
                        className="fade-settle cursor-pointer rounded-md border border-parchment-border bg-ivory px-3 py-1.5 text-left text-xs text-ink hover:border-maroon/40 hover:bg-vellum/60 dark:border-dark-border dark:bg-walnut dark:text-parchment-text dark:hover:bg-walnut/80"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={
                    msg.role === 'user'
                      ? 'ml-auto max-w-[85%] rounded-md bg-vellum px-4 py-3 text-sm text-ink dark:bg-walnut dark:text-parchment-text'
                      : 'space-y-2 border-b border-parchment-border pb-5 last:border-b-0 dark:border-dark-border'
                  }
                >
                  {msg.role === 'user' ? (
                    <p>{msg.content}</p>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2 text-xs text-sepia dark:text-sand-muted">
                        <span className="font-semibold text-maroon dark:text-gold-soft">
                          Shloka Vaani Teacher
                        </span>
                        {msg.spokenText && (
                          <button
                            type="button"
                            onClick={() =>
                              onSpeakText(msg.spokenText!, 'Teacher reply', 'en-US')
                            }
                            className="inline-flex cursor-pointer items-center gap-1 text-xs text-sepia hover:text-maroon dark:text-sand-muted dark:hover:text-gold-soft"
                          >
                            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Listen
                          </button>
                        )}
                      </div>
                      <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink dark:text-parchment-text">
                        {msg.content}
                      </p>
                      {(msg.sourceAttribution || msg.epistemicNote) && (
                        <div className="pt-1 text-xs leading-relaxed text-sepia dark:text-sand-muted">
                          {msg.sourceAttribution && (
                            <p>Source: {msg.sourceAttribution}</p>
                          )}
                          {msg.epistemicNote && <p>{msg.epistemicNote}</p>}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-2 text-sm text-sepia dark:text-sand-muted">
                <Loader2 className="h-4 w-4 animate-spin text-maroon dark:text-gold-soft" />
                Consulting the verse and commentary…
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {error && (
            <div
              role="alert"
              className="mx-6 mb-3 flex items-start gap-2 rounded-md border border-maroon/30 bg-maroon/5 px-3.5 py-2.5 text-xs text-maroon dark:border-crimson-soft/40 dark:bg-crimson-soft/10 dark:text-crimson-soft"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(input);
            }}
            className="flex items-center gap-2 border-t border-parchment-border p-4 dark:border-dark-border"
          >
            <button
              type="button"
              onClick={() => void toggleVoiceInput()}
              disabled={transcribing}
              aria-label={recording ? 'Stop voice recording' : 'Speak question or command'}
              className={`fade-settle inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-md border ${
                recording
                  ? 'border-maroon bg-maroon text-ivory dark:border-crimson-soft dark:bg-crimson-soft dark:text-obsidian'
                  : 'border-parchment-border bg-ivory text-ink hover:border-maroon/40 dark:border-dark-border dark:bg-walnut dark:text-parchment-text'
              }`}
            >
              {transcribing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : recording ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                recording
                  ? 'Listening… tap microphone again to send'
                  : transcribing
                  ? 'Transcribing your voice…'
                  : 'Ask about this shloka or say “repeat the second line”…'
              }
              className="w-full rounded-md border border-parchment-border bg-ivory px-3.5 py-2.5 text-sm text-ink placeholder:text-sepia/70 focus:border-maroon focus:outline-none dark:border-dark-border dark:bg-walnut dark:text-parchment-text dark:placeholder:text-sand-muted/70"
            />

            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message to teacher"
              className="fade-settle inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-maroon px-4 text-xs font-semibold text-ivory hover:bg-maroon-hover disabled:opacity-50 dark:bg-crimson-soft dark:text-obsidian"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Send
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
