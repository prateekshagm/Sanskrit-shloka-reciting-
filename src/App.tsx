import { AlertCircle, Loader2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { Footer } from './components/Footer';
import { Header, type NavPage } from './components/Header';
import { HomeView } from './components/HomeView';
import { LibraryView } from './components/LibraryView';
import { PracticeView } from './components/PracticeView';
import { ReaderView } from './components/ReaderView';
import { SettingsView } from './components/SettingsView';
import { TeacherView } from './components/TeacherView';
import { UploadReviewModal } from './components/UploadReviewModal';
import { useAudioEngine } from './hooks/useAudioEngine';
import { api } from './services/api';
import type {
  AppStatePayload,
  ChatMessage,
  Scripture,
  Shloka,
  TeacherCommandAction,
  UserSettings,
  VoiceProfile,
} from './types/shloka';
import { formatVerseReference } from './utils/sanskrit';

export default function App() {
  const [appState, setAppState] = useState<AppStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activePage, setActivePage] = useState<NavPage>('home');
  const [selectedScriptureId, setSelectedScriptureId] = useState<string>('bhagavad-gita');
  const [selectedShlokaId, setSelectedShlokaId] = useState<string>('bg-2-47');
  const [uploadOpen, setUploadOpen] = useState(false);

  // Sync Tailwind v4 `.dark` class on <html>
  const applyTheme = useCallback((theme: 'light' | 'dark') => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('shloka-vaani-theme', theme);
    } catch {
      // Ignore storage errors in sandboxed iframes
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.getState();
        if (cancelled) return;
        setAppState(data);
        setSelectedScriptureId(
          data.lastActive.scriptureId || data.scriptures[0]?.id || ''
        );
        setSelectedShlokaId(
          data.lastActive.shlokaId || data.scriptures[0]?.shlokas[0]?.id || ''
        );
        applyTheme(data.settings.theme);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load Shloka Vaani data.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyTheme]);

  const activeScripture: Scripture | undefined = useMemo(() => {
    if (!appState) return undefined;
    return (
      appState.scriptures.find((s) => s.id === selectedScriptureId) ??
      appState.scriptures[0]
    );
  }, [appState, selectedScriptureId]);

  const activeShloka: Shloka | undefined = useMemo(() => {
    if (!activeScripture) return undefined;
    return (
      activeScripture.shlokas.find((sh) => sh.id === selectedShlokaId) ??
      activeScripture.shlokas[0]
    );
  }, [activeScripture, selectedShlokaId]);

  const activeShlokaIndex = useMemo(() => {
    if (!activeScripture || !activeShloka) return -1;
    return activeScripture.shlokas.findIndex((sh) => sh.id === activeShloka.id);
  }, [activeScripture, activeShloka]);

  const handleMoveToShloka = useCallback(
    (scriptureId: string, shlokaId: string, page?: NavPage) => {
      setSelectedScriptureId(scriptureId);
      setSelectedShlokaId(shlokaId);
      if (page) setActivePage(page);
      void api
        .recordProgress({ shlokaId, status: 'in_progress' })
        .then((res) => setAppState(res.state))
        .catch(() => {
          // Non-fatal background recency sync
        });
    },
    []
  );

  const handlePrevShloka = useCallback(() => {
    if (!activeScripture || activeShlokaIndex <= 0) return;
    const prev = activeScripture.shlokas[activeShlokaIndex - 1];
    handleMoveToShloka(activeScripture.id, prev.id);
  }, [activeScripture, activeShlokaIndex, handleMoveToShloka]);

  const handleNextShloka = useCallback(() => {
    if (!activeScripture || activeShlokaIndex < 0) return;
    const next = activeScripture.shlokas[activeShlokaIndex + 1];
    if (next) {
      handleMoveToShloka(activeScripture.id, next.id);
    }
  }, [activeScripture, activeShlokaIndex, handleMoveToShloka]);

  const audio = useAudioEngine({
    defaultVoice: appState?.settings.defaultVoice ?? 'Charon',
    defaultStyle: appState?.settings.defaultRecitationStyle ?? 'traditional_chant',
    onPlaybackRecorded: (payload) => {
      void api
        .recordPlaybackHistory(payload)
        .then((res) =>
          setAppState((prev) =>
            prev ? { ...prev, playbackHistory: res.playbackHistory } : prev
          )
        )
        .catch(() => {});
    },
    onContinuousAdvance: () => {
      if (!activeScripture || activeShlokaIndex < 0) return;
      const next = activeScripture.shlokas[activeShlokaIndex + 1];
      if (next) {
        handleMoveToShloka(activeScripture.id, next.id);
        void audio.play({
          text: next.originalText,
          shloka: next,
          label: formatVerseReference(activeScripture.title, next),
          languageHint: 'sa-IN',
          style: appState?.settings.defaultRecitationStyle ?? 'traditional_chant',
        });
      }
    },
  });

  const handlePlayShloka = useCallback(
    (scripture: Scripture, shloka: Shloka, slow = false) => {
      void audio.play({
        text: shloka.originalText,
        shloka,
        label: formatVerseReference(scripture.title, shloka),
        languageHint: 'sa-IN',
        style: slow
          ? 'slow_learning'
          : appState?.settings.defaultRecitationStyle ?? 'traditional_chant',
        rate: slow ? 0.65 : 1.0,
      });
    },
    [audio, appState?.settings.defaultRecitationStyle]
  );

  const handleExecuteTeacherCommand = useCallback(
    (command: TeacherCommandAction) => {
      if (!activeScripture || !activeShloka) return;
      switch (command.type) {
        case 'play':
          handlePlayShloka(activeScripture, activeShloka, false);
          break;
        case 'play_slow':
          handlePlayShloka(activeScripture, activeShloka, true);
          break;
        case 'pause':
          audio.pause();
          break;
        case 'resume':
          audio.resume();
          break;
        case 'replay':
          audio.replay();
          break;
        case 'repeat_line': {
          const line = activeShloka.lines[command.lineIndex];
          if (line) {
            void audio.play({
              text: line,
              shloka: activeShloka,
              label: `${formatVerseReference(activeScripture.title, activeShloka)} · Line ${
                command.lineIndex + 1
              }`,
              languageHint: 'sa-IN',
              style: 'slow_learning',
              lineIndex: command.lineIndex,
            });
          }
          break;
        }
        case 'explain_word': {
          const word = activeShloka.wordBreakdowns[command.wordIndex];
          if (word) {
            void audio.play({
              text: word.sanskritWord,
              label: `Word: ${word.transliteration}`,
              languageHint: 'sa-IN',
              style: 'slow_learning',
              rate: 0.75,
            });
          }
          break;
        }
        case 'next_shloka': {
          const next = activeScripture.shlokas[activeShlokaIndex + 1];
          if (next) {
            handleMoveToShloka(activeScripture.id, next.id);
            handlePlayShloka(activeScripture, next, false);
          }
          break;
        }
        case 'prev_shloka': {
          const prev = activeScripture.shlokas[activeShlokaIndex - 1];
          if (prev) {
            handleMoveToShloka(activeScripture.id, prev.id);
            handlePlayShloka(activeScripture, prev, false);
          }
          break;
        }
        case 'open_pronunciation':
          setActivePage('practice');
          break;
        default:
          break;
      }
    },
    [activeScripture, activeShloka, activeShlokaIndex, audio, handleMoveToShloka, handlePlayShloka]
  );

  const handleUpdateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      if (patch.theme) {
        applyTheme(patch.theme);
      }
      const res = await api.updateSettings(patch);
      setAppState((prev) => (prev ? { ...prev, settings: res.settings } : prev));
    },
    [applyTheme]
  );

  const handleToggleBookmark = useCallback(async (shlokaId: string) => {
    const res = await api.toggleBookmark(shlokaId);
    setAppState((prev) => (prev ? { ...prev, bookmarks: res.bookmarks } : prev));
  }, []);

  const handleMarkStatus = useCallback(
    async (shlokaId: string, status: 'studied' | 'practiced') => {
      const res = await api.recordProgress({ shlokaId, status });
      setAppState(res.state);
    },
    []
  );

  const handleMessagesChange = useCallback(
    (sessionKey: string, nextMessages: ChatMessage[]) => {
      setAppState((prev) =>
        prev
          ? {
              ...prev,
              conversations: { ...prev.conversations, [sessionKey]: nextMessages },
            }
          : prev
      );
    },
    []
  );

  const handleClearSession = useCallback(async (sessionKey: string) => {
    await api.clearTeacherHistory(sessionKey);
    setAppState((prev) => {
      if (!prev) return prev;
      const nextConv = { ...prev.conversations };
      delete nextConv[sessionKey];
      return { ...prev, conversations: nextConv };
    });
  }, []);

  const handlePreviewVoice = useCallback(
    (voice: VoiceProfile) => {
      void api.updateSettings({ defaultVoice: voice }).then((res) => {
        setAppState((prev) => (prev ? { ...prev, settings: res.settings } : prev));
        void audio.play({
          text: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।',
          label: `Voice preview · ${voice}`,
          languageHint: 'sa-IN',
          style: 'traditional_chant',
          rate: 0.9,
        });
      });
    },
    [audio]
  );

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-ivory text-ink dark:bg-obsidian dark:text-parchment-text">
        <Loader2 className="h-6 w-6 animate-spin text-maroon dark:text-gold-soft" />
        <p className="font-display mt-3 text-xl">Opening Shloka Vaani…</p>
      </div>
    );
  }

  if (loadError || !appState || !activeScripture || !activeShloka) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-6 text-center text-ink dark:bg-obsidian dark:text-parchment-text">
        <AlertCircle className="h-7 w-7 text-maroon dark:text-crimson-soft" />
        <h1 className="font-display mt-3 text-3xl font-semibold">
          Unable to load the scripture library
        </h1>
        <p className="mt-2 max-w-md text-sm text-sepia dark:text-sand-muted">
          {loadError || 'No scriptures are currently available.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 cursor-pointer rounded-md bg-maroon px-5 py-2.5 text-xs font-semibold text-ivory dark:bg-crimson-soft dark:text-obsidian"
        >
          Reload
        </button>
      </div>
    );
  }

  const featuredScripture = appState.scriptures.find((s) => s.id === 'bhagavad-gita') ?? activeScripture;
  const featuredShloka = featuredScripture.shlokas.find((sh) => sh.id === 'bg-2-47') ?? activeShloka;
  const progressItem = appState.progress.find((p) => p.shlokaId === activeShloka.id);

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-ink dark:bg-obsidian dark:text-parchment-text">
      <Header
        activePage={activePage}
        onNavigate={(page) => {
          setActivePage(page);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenUpload={() => setUploadOpen(true)}
      />

      <main
        className={`mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10 ${
          audio.hasActiveTrack ? 'pb-28' : ''
        }`}
      >
        {activePage === 'home' && (
          <HomeView
            state={appState}
            featuredScripture={featuredScripture}
            featuredShloka={featuredShloka}
            isPlayingFeatured={
              audio.isPlaying && audio.activeShlokaId === featuredShloka.id
            }
            onPlayShloka={handlePlayShloka}
            onPauseAudio={audio.pause}
            onOpenShloka={(scrId, shId, page = 'reader') => {
              handleMoveToShloka(scrId, shId, page);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onNavigate={(page) => {
              setActivePage(page);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenUpload={() => setUploadOpen(true)}
          />
        )}

        {activePage === 'library' && (
          <LibraryView
            scriptures={appState.scriptures}
            bookmarks={appState.bookmarks}
            onOpenShloka={(scrId, shId) => {
              handleMoveToShloka(scrId, shId, 'reader');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenUpload={() => setUploadOpen(true)}
            onRenameScripture={async (id, title) => {
              const res = await api.renameScripture(id, title);
              setAppState(res.state);
            }}
            onDeleteScripture={async (id) => {
              const res = await api.deleteScripture(id);
              setAppState(res.state);
              if (id === selectedScriptureId && res.state.scriptures[0]) {
                setSelectedScriptureId(res.state.scriptures[0].id);
                setSelectedShlokaId(res.state.scriptures[0].shlokas[0]?.id ?? '');
              }
            }}
          />
        )}

        {activePage === 'reader' && (
          <ReaderView
            scriptures={appState.scriptures}
            scripture={activeScripture}
            shloka={activeShloka}
            isBookmarked={appState.bookmarks.includes(activeShloka.id)}
            progressItem={progressItem}
            settings={appState.settings}
            audio={{
              isLoading: audio.isLoading,
              isPlaying: audio.isPlaying,
              isPaused: audio.isPaused,
              repeat: audio.repeat,
              continuousChapter: audio.continuousChapter,
              rate: audio.rate,
              activeShlokaId: audio.activeShlokaId,
              activeLineIndex: audio.activeLineIndex,
              honestyLabel: audio.honestyLabel,
              error: audio.error,
            }}
            onSelectScripture={(scrId) => {
              const found = appState.scriptures.find((s) => s.id === scrId);
              if (found?.shlokas[0]) {
                handleMoveToShloka(found.id, found.shlokas[0].id);
              }
            }}
            onSelectShloka={(shId) => handleMoveToShloka(activeScripture.id, shId)}
            onPrev={handlePrevShloka}
            onNext={handleNextShloka}
            hasPrev={activeShlokaIndex > 0}
            hasNext={activeShlokaIndex < activeScripture.shlokas.length - 1}
            onPlayFull={() => handlePlayShloka(activeScripture, activeShloka, false)}
            onPlaySlow={() => handlePlayShloka(activeScripture, activeShloka, true)}
            onPlayLineByLine={() => {
              void audio.play({
                text: activeShloka.originalText,
                shloka: activeShloka,
                label: `${formatVerseReference(activeScripture.title, activeShloka)} · Line by line`,
                languageHint: 'sa-IN',
                style: 'slow_learning',
                rate: 0.85,
                lineByLine: true,
              });
            }}
            onPlayLine={(lineIndex) => {
              const lineText = activeShloka.lines[lineIndex];
              if (!lineText) return;
              void audio.play({
                text: lineText,
                shloka: activeShloka,
                label: `${formatVerseReference(activeScripture.title, activeShloka)} · Line ${
                  lineIndex + 1
                }`,
                languageHint: 'sa-IN',
                style: appState.settings.defaultRecitationStyle,
                lineIndex,
              });
            }}
            onPlayWord={(wordText, transliteration) => {
              void audio.play({
                text: wordText,
                label: `Word · ${transliteration}`,
                languageHint: 'sa-IN',
                style: 'slow_learning',
                rate: 0.78,
              });
            }}
            onPauseResume={() => {
              if (audio.isPlaying) audio.pause();
              else audio.resume();
            }}
            onReplay={audio.replay}
            onToggleRepeat={() => audio.setRepeat((r) => !r)}
            onToggleContinuous={() => audio.setContinuousChapter((c) => !c)}
            onToggleBookmark={() => void handleToggleBookmark(activeShloka.id)}
            onMarkStudied={() => void handleMarkStatus(activeShloka.id, 'studied')}
            onOpenTeacher={() => {
              setActivePage('teacher');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenPractice={() => {
              setActivePage('practice');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSaveEdit={async (patch) => {
              const res = await api.updateShloka(activeShloka.id, patch);
              setAppState(res.state);
            }}
            onAnalyzeWords={async () => {
              const res = await api.analyzeShloka(activeShloka.id);
              setAppState(res.state);
            }}
          />
        )}

        {activePage === 'teacher' && (
          <TeacherView
            scripture={activeScripture}
            shloka={activeShloka}
            messages={appState.conversations[activeScripture.id] ?? []}
            autoReadReplies={appState.settings.autoReadTeacherReplies}
            onMessagesChange={handleMessagesChange}
            onClearSession={handleClearSession}
            onExecuteCommand={handleExecuteTeacherCommand}
            onSpeakText={(text, label, lang) => {
              void audio.play({
                text,
                label,
                languageHint: lang,
                style: lang === 'sa-IN' ? 'traditional_chant' : 'clear_reading',
                rate: 1.0,
              });
            }}
            onToggleAutoRead={() =>
              void handleUpdateSettings({
                autoReadTeacherReplies: !appState.settings.autoReadTeacherReplies,
              })
            }
          />
        )}

        {activePage === 'practice' && (
          <PracticeView
            scriptures={appState.scriptures}
            scripture={activeScripture}
            shloka={activeShloka}
            onSelectShloka={(scrId, shId) => handleMoveToShloka(scrId, shId)}
            onPlayTarget={(text, label, slow) => {
              void audio.play({
                text,
                shloka: text === activeShloka.originalText ? activeShloka : undefined,
                label,
                languageHint: 'sa-IN',
                style: slow ? 'slow_learning' : 'traditional_chant',
                rate: slow ? 0.65 : 1.0,
              });
            }}
            onMarkPracticed={() => void handleMarkStatus(activeShloka.id, 'practiced')}
          />
        )}

        {activePage === 'settings' && (
          <SettingsView
            state={appState}
            onUpdateSettings={handleUpdateSettings}
            onOpenShloka={(scrId, shId) => {
              handleMoveToShloka(scrId, shId, 'reader');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onPreviewVoice={handlePreviewVoice}
          />
        )}
      </main>

      <Footer
        theme={appState.settings.theme}
        onToggleTheme={() =>
          void handleUpdateSettings({
            theme: appState.settings.theme === 'dark' ? 'light' : 'dark',
          })
        }
        onNavigate={(page) => {
          setActivePage(page);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <AudioPlayerBar
        visible={audio.hasActiveTrack}
        isLoading={audio.isLoading}
        isPlaying={audio.isPlaying}
        isPaused={audio.isPaused}
        repeat={audio.repeat}
        rate={audio.rate}
        activeLabel={audio.activeLabel}
        honestyLabel={audio.honestyLabel}
        error={audio.error}
        currentTime={audio.currentTime}
        duration={audio.duration}
        onPlayPause={() => {
          if (audio.isPlaying) audio.pause();
          else audio.resume();
        }}
        onReplay={audio.replay}
        onToggleRepeat={() => audio.setRepeat((r) => !r)}
        onChangeRate={audio.setRate}
        onPrev={activeShlokaIndex > 0 ? handlePrevShloka : undefined}
        onNext={
          activeShlokaIndex < activeScripture.shlokas.length - 1
            ? handleNextShloka
            : undefined
        }
        onSeek={audio.seek}
        onClose={audio.stop}
      />

      <UploadReviewModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSaved={(nextState, newScriptureId) => {
          setAppState(nextState);
          const created = nextState.scriptures.find((s) => s.id === newScriptureId);
          if (created?.shlokas[0]) {
            setSelectedScriptureId(created.id);
            setSelectedShlokaId(created.shlokas[0].id);
            setActivePage('reader');
          } else {
            setActivePage('library');
          }
        }}
      />
    </div>
  );
}
