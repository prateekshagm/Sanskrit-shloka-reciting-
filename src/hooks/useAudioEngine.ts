import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import type {
  AudioSourceKind,
  RecitationStyle,
  Shloka,
  VoiceProfile,
} from '../types/shloka';

export interface PlayRequest {
  text: string;
  shloka?: Shloka;
  label: string;
  languageHint?: 'sa-IN' | 'en-US';
  style?: RecitationStyle;
  rate?: number;
  lineIndex?: number | null;
  lineByLine?: boolean;
  onComplete?: () => void;
}

export function useAudioEngine(params: {
  defaultVoice: VoiceProfile;
  defaultStyle: RecitationStyle;
  onPlaybackRecorded?: (payload: {
    shlokaId: string;
    recitationStyle: RecitationStyle;
    rate: number;
    sourceKind: AudioSourceKind;
  }) => void;
  onContinuousAdvance?: () => void;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [continuousChapter, setContinuousChapter] = useState(false);
  const [rate, setRateState] = useState(1.0);
  const [activeLabel, setActiveLabel] = useState('');
  const [activeShlokaId, setActiveShlokaId] = useState<string | null>(null);
  const [activeLineIndex, setActiveLineIndex] = useState<number | null>(null);
  const [sourceKind, setSourceKind] = useState<AudioSourceKind | null>(null);
  const [honestyLabel, setHonestyLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const runTokenRef = useRef(0);
  const lastRequestRef = useRef<PlayRequest | null>(null);
  const repeatRef = useRef(repeat);
  const continuousRef = useRef(continuousChapter);
  const rateRef = useRef(rate);
  const voiceRef = useRef(params.defaultVoice);
  const styleRef = useRef(params.defaultStyle);
  const onAdvanceRef = useRef(params.onContinuousAdvance);
  const onRecordedRef = useRef(params.onPlaybackRecorded);

  useEffect(() => { repeatRef.current = repeat; }, [repeat]);
  useEffect(() => { continuousRef.current = continuousChapter; }, [continuousChapter]);
  useEffect(() => { rateRef.current = rate; }, [rate]);
  useEffect(() => { voiceRef.current = params.defaultVoice; }, [params.defaultVoice]);
  useEffect(() => { styleRef.current = params.defaultStyle; }, [params.defaultStyle]);
  useEffect(() => { onAdvanceRef.current = params.onContinuousAdvance; }, [params.onContinuousAdvance]);
  useEffect(() => { onRecordedRef.current = params.onPlaybackRecorded; }, [params.onPlaybackRecorded]);

  const stopInternal = useCallback((resetMeta = false) => {
    runTokenRef.current += 1;
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.ontimeupdate = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setIsPaused(false);
    setIsLoading(false);
    setCurrentTime(0);
    setDuration(0);
    if (resetMeta) {
      setActiveLineIndex(null);
      setActiveLabel('');
      setActiveShlokaId(null);
      setError(null);
    }
  }, []);

  const stop = useCallback(() => stopInternal(true), [stopInternal]);

  const setRate = useCallback((nextRate: number) => {
    setRateState(nextRate);
    rateRef.current = nextRate;
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  }, []);

  const playSingleClip = useCallback(
    async (
      req: {
        text: string;
        languageHint: 'sa-IN' | 'en-US';
        style: RecitationStyle;
        playbackRate: number;
        shlokaId?: string;
      },
      token: number
    ): Promise<AudioSourceKind> => {
      const result = await api.synthesizeAudio({
        text: req.text,
        languageHint: req.languageHint,
        style: req.style,
        voice: voiceRef.current,
        shlokaId: req.shlokaId,
      });

      if (token !== runTokenRef.current) {
        return result.sourceKind;
      }

      setSourceKind(result.sourceKind);
      setHonestyLabel(result.honestyLabel);

      if (result.sourceKind === 'browser_fallback') {
        if (result.notice) {
          setError(result.notice);
        }
        await new Promise<void>((resolve, reject) => {
          if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
            reject(new Error('Audio playback unavailable in this browser.'));
            return;
          }
          const utterance = new SpeechSynthesisUtterance(req.text);
          utterance.lang = req.languageHint;
          utterance.rate = Math.max(0.5, Math.min(1.5, req.playbackRate));
          utterance.onend = () => resolve();
          utterance.onerror = () => reject(new Error('Browser speech fallback failed.'));
          setIsLoading(false);
          setIsPlaying(true);
          setIsPaused(false);
          window.speechSynthesis.speak(utterance);
        });
        return 'browser_fallback';
      }

      let srcUrl = result.audioUrl ?? '';
      if (!srcUrl && result.audioBase64) {
        const binary = atob(result.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: result.mimeType || 'audio/wav' });
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        srcUrl = URL.createObjectURL(blob);
        objectUrlRef.current = srcUrl;
      }

      if (!srcUrl) {
        throw new Error('No playable audio source was returned.');
      }

      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const audio = audioRef.current;
      audio.src = srcUrl;
      audio.playbackRate = req.playbackRate;
      audio.preservesPitch = true;

      await new Promise<void>((resolve, reject) => {
        audio.onloadedmetadata = () => {
          if (token === runTokenRef.current) {
            setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
          }
        };
        audio.ontimeupdate = () => {
          if (token === runTokenRef.current) {
            setCurrentTime(audio.currentTime);
            // Approximate line highlight during continuous whole-verse audio.
            const activeReq = lastRequestRef.current;
            if (
              activeReq &&
              !activeReq.lineByLine &&
              activeReq.lineIndex === undefined &&
              activeReq.shloka &&
              activeReq.shloka.lines.length > 0 &&
              audio.duration > 0
            ) {
              const ratio = audio.currentTime / audio.duration;
              const estLine = Math.min(
                activeReq.shloka.lines.length - 1,
                Math.floor(ratio * activeReq.shloka.lines.length)
              );
              setActiveLineIndex(estLine);
            }
          }
        };
        audio.onended = () => resolve();
        audio.onerror = () => reject(new Error('Audio element failed to play the recitation.'));
        setIsLoading(false);
        setIsPlaying(true);
        setIsPaused(false);
        audio.play().catch((playErr) => {
          reject(
            new Error(
              playErr instanceof Error
                ? playErr.message
                : 'Playback was blocked by the browser. Click Play to listen.'
            )
          );
        });
      });

      return result.sourceKind;
    },
    []
  );

  const play = useCallback(
    async (req: PlayRequest) => {
      stopInternal(false);
      const token = runTokenRef.current;
      lastRequestRef.current = req;

      const targetRate = req.rate ?? rateRef.current;
      if (req.rate !== undefined) {
        setRateState(req.rate);
        rateRef.current = req.rate;
      }

      const targetStyle = req.style ?? styleRef.current;
      const languageHint = req.languageHint ?? 'sa-IN';

      setError(null);
      setIsLoading(true);
      setActiveLabel(req.label);
      setActiveShlokaId(req.shloka?.id ?? null);
      setActiveLineIndex(req.lineIndex ?? (req.lineByLine ? 0 : null));

      try {
        let usedSource: AudioSourceKind = 'gemini_tts_synthesis';

        if (req.lineByLine && req.shloka && req.shloka.lines.length > 0) {
          for (let i = 0; i < req.shloka.lines.length; i += 1) {
            if (token !== runTokenRef.current) return;
            setActiveLineIndex(i);
            setIsLoading(true);
            usedSource = await playSingleClip(
              {
                text: req.shloka.lines[i],
                languageHint: 'sa-IN',
                style: targetStyle,
                playbackRate: targetRate,
              },
              token
            );
            if (token !== runTokenRef.current) return;
            if (i < req.shloka.lines.length - 1) {
              await new Promise((r) => setTimeout(r, 420));
            }
          }
        } else {
          usedSource = await playSingleClip(
            {
              text: req.text,
              languageHint,
              style: targetStyle,
              playbackRate: targetRate,
              shlokaId: req.shloka?.id,
            },
            token
          );
        }

        if (token !== runTokenRef.current) return;

        if (req.shloka && onRecordedRef.current) {
          onRecordedRef.current({
            shlokaId: req.shloka.id,
            recitationStyle: targetStyle,
            rate: targetRate,
            sourceKind: usedSource,
          });
        }

        setIsPlaying(false);
        setIsPaused(false);
        setIsLoading(false);

        if (repeatRef.current) {
          void play(req);
          return;
        }
        if (req.onComplete) {
          req.onComplete();
          return;
        }
        if (continuousRef.current && req.shloka && req.lineIndex === undefined && onAdvanceRef.current) {
          onAdvanceRef.current();
        } else {
          setActiveLineIndex(null);
        }
      } catch (err) {
        if (token !== runTokenRef.current) return;
        setIsLoading(false);
        setIsPlaying(false);
        setIsPaused(false);
        setError(err instanceof Error ? err.message : 'Unable to play audio.');
      }
    },
    [playSingleClip, stopInternal]
  );

  const pause = useCallback(() => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPlaying(false);
      setIsPaused(true);
      return;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis?.speaking) {
      window.speechSynthesis.pause();
      setIsPlaying(false);
      setIsPaused(true);
    }
  }, []);

  const resume = useCallback(() => {
    if (audioRef.current && audioRef.current.paused && audioRef.current.src) {
      audioRef.current.play().catch((err) => {
        setError(err instanceof Error ? err.message : 'Could not resume playback.');
      });
      setIsPlaying(true);
      setIsPaused(false);
      return;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis?.paused) {
      window.speechSynthesis.resume();
      setIsPlaying(true);
      setIsPaused(false);
      return;
    }
    if (lastRequestRef.current) {
      void play(lastRequestRef.current);
    }
  }, [play]);

  const replay = useCallback(() => {
    if (lastRequestRef.current) {
      void play(lastRequestRef.current);
    }
  }, [play]);

  const seek = useCallback((seconds: number) => {
    if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
      audioRef.current.currentTime = Math.max(0, Math.min(audioRef.current.duration, seconds));
      setCurrentTime(audioRef.current.currentTime);
    }
  }, []);

  useEffect(() => {
    return () => {
      stopInternal(true);
    };
  }, [stopInternal]);

  return {
    isLoading,
    isPlaying,
    isPaused,
    repeat,
    setRepeat,
    continuousChapter,
    setContinuousChapter,
    rate,
    setRate,
    activeLabel,
    activeShlokaId,
    activeLineIndex,
    sourceKind,
    honestyLabel,
    error,
    clearError: () => setError(null),
    currentTime,
    duration,
    hasActiveTrack: Boolean(activeLabel || isLoading || isPlaying || isPaused),
    play,
    pause,
    resume,
    replay,
    stop,
    seek,
  };
}
