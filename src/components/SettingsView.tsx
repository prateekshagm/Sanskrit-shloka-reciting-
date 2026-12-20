import { ArrowRight, Bookmark, Moon, Sun, Volume2 } from 'lucide-react';
import type {
  AppStatePayload,
  RecitationStyle,
  Scripture,
  Shloka,
  UserSettings,
  VoiceProfile,
} from '../types/shloka';
import { formatRelativeTime, formatVerseReference } from '../utils/sanskrit';

interface SettingsViewProps {
  state: AppStatePayload;
  onUpdateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  onOpenShloka: (scriptureId: string, shlokaId: string) => void;
  onPreviewVoice: (voice: VoiceProfile) => void;
}

const VOICES: Array<{ id: VoiceProfile; note: string }> = [
  { id: 'Charon', note: 'Deep, calm, measured' },
  { id: 'Kore', note: 'Clear, steady, warm' },
  { id: 'Puck', note: 'Crisp, attentive' },
  { id: 'Fenrir', note: 'Grounded, resonant' },
  { id: 'Zephyr', note: 'Gentle, peaceful' },
];

export function SettingsView({
  state,
  onUpdateSettings,
  onOpenShloka,
  onPreviewVoice,
}: SettingsViewProps) {
  const { settings } = state;

  const findPair = (shlokaId: string): { scripture: Scripture; shloka: Shloka } | null => {
    for (const s of state.scriptures) {
      const sh = s.shlokas.find((item) => item.id === shlokaId);
      if (sh) return { scripture: s, shloka: sh };
    }
    return null;
  };

  const bookmarkedPairs = state.bookmarks
    .map(findPair)
    .filter((x): x is { scripture: Scripture; shloka: Shloka } => Boolean(x));

  return (
    <div className="space-y-12">
      <div className="border-b border-parchment-border pb-5 dark:border-dark-border">
        <h1 className="font-display text-4xl font-semibold text-ink dark:text-parchment-text">
          Settings & Bookmarks
        </h1>
        <p className="mt-1.5 text-sm text-sepia dark:text-sand-muted">
          Personalize reading appearance, recitation voice preferences, commentary defaults, and
          saved verses.
        </p>
      </div>

      <div className="grid gap-10 lg:grid-cols-12">
        {/* Preferences */}
        <div className="space-y-8 lg:col-span-7">
          <section className="space-y-4 rounded-lg border border-parchment-border bg-paper p-6 dark:border-dark-border dark:bg-espresso">
            <h2 className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
              Appearance & Reading
            </h2>

            <div className="flex items-center justify-between gap-4 border-b border-parchment-border pb-4 dark:border-dark-border">
              <div>
                <p className="text-sm font-medium text-ink dark:text-parchment-text">Color Theme</p>
                <p className="text-xs text-sepia dark:text-sand-muted">
                  Choose warm ivory daylight or deep espresso evening study mode.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  void onUpdateSettings({
                    theme: settings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                className="fade-settle inline-flex cursor-pointer items-center gap-2 rounded-md border border-parchment-border bg-ivory px-3.5 py-2 text-xs font-medium text-ink dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
              >
                {settings.theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                    Switch to Light
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                    Switch to Dark
                  </>
                )}
              </button>
            </div>

            <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
              <div>
                <span className="block text-sm font-medium text-ink dark:text-parchment-text">
                  Show Roman Transliteration (IAST)
                </span>
                <span className="block text-xs text-sepia dark:text-sand-muted">
                  Display IAST lines beneath original Devanagari script.
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.showTransliteration}
                onChange={(e) =>
                  void onUpdateSettings({ showTransliteration: e.target.checked })
                }
                className="h-4 w-4 accent-maroon dark:accent-gold-soft"
              />
            </label>

            <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
              <div>
                <span className="block text-sm font-medium text-ink dark:text-parchment-text">
                  Auto-read Teacher Explanations
                </span>
                <span className="block text-xs text-sepia dark:text-sand-muted">
                  Automatically speak English explanations after each teacher response.
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.autoReadTeacherReplies}
                onChange={(e) =>
                  void onUpdateSettings({ autoReadTeacherReplies: e.target.checked })
                }
                className="h-4 w-4 accent-maroon dark:accent-gold-soft"
              />
            </label>
          </section>

          <section className="space-y-4 rounded-lg border border-parchment-border bg-paper p-6 dark:border-dark-border dark:bg-espresso">
            <h2 className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
              Voice & Teacher Defaults
            </h2>
            <p className="text-xs text-sepia dark:text-sand-muted">
              Active provider: {state.audioProviderInfo.activeProvider}.{' '}
              {state.audioProviderInfo.honestyNotice}
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-sepia dark:text-sand-muted">
                  Default Recitation Style
                </span>
                <select
                  value={settings.defaultRecitationStyle}
                  onChange={(e) =>
                    void onUpdateSettings({
                      defaultRecitationStyle: e.target.value as RecitationStyle,
                    })
                  }
                  className="mt-1.5 w-full cursor-pointer rounded-md border border-parchment-border bg-ivory px-3 py-2 text-sm text-ink dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
                >
                  <option value="traditional_chant">Traditional Chant Style (AI TTS)</option>
                  <option value="clear_reading">Clear Study Reading</option>
                  <option value="slow_learning">Slow Learning Articulation</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-sepia dark:text-sand-muted">
                  English Explanation Depth
                </span>
                <select
                  value={settings.explanationDepth}
                  onChange={(e) =>
                    void onUpdateSettings({
                      explanationDepth: e.target.value as UserSettings['explanationDepth'],
                    })
                  }
                  className="mt-1.5 w-full cursor-pointer rounded-md border border-parchment-border bg-ivory px-3 py-2 text-sm text-ink dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
                >
                  <option value="concise">Concise</option>
                  <option value="detailed">Detailed</option>
                  <option value="scholarly">Scholarly</option>
                </select>
              </label>
            </div>

            <div className="space-y-2 pt-2">
              <p className="text-xs font-medium text-sepia dark:text-sand-muted">
                Synthesized Voice Profile
              </p>
              <div className="divide-y divide-parchment-border rounded-md border border-parchment-border dark:divide-dark-border dark:border-dark-border">
                {VOICES.map((voice) => (
                  <div
                    key={voice.id}
                    className="flex items-center justify-between gap-4 px-4 py-3"
                  >
                    <label className="flex cursor-pointer items-center gap-3">
                      <input
                        type="radio"
                        name="defaultVoice"
                        checked={settings.defaultVoice === voice.id}
                        onChange={() => void onUpdateSettings({ defaultVoice: voice.id })}
                        className="accent-maroon dark:accent-gold-soft"
                      />
                      <span>
                        <span className="block text-sm font-medium text-ink dark:text-parchment-text">
                          {voice.id}
                        </span>
                        <span className="block text-xs text-sepia dark:text-sand-muted">
                          {voice.note}
                        </span>
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => onPreviewVoice(voice.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-parchment-border px-2.5 py-1.5 text-xs text-sepia hover:text-maroon dark:border-dark-border dark:text-sand-muted dark:hover:text-gold-soft"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Preview
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Bookmarks & History */}
        <div className="space-y-8 lg:col-span-5">
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
              Bookmarked Shlokas ({bookmarkedPairs.length})
            </h2>
            {bookmarkedPairs.length === 0 ? (
              <p className="rounded-lg border border-parchment-border bg-paper p-5 text-sm text-sepia dark:border-dark-border dark:bg-espresso dark:text-sand-muted">
                No verses bookmarked yet. Save verses from the Reader to return to them quickly.
              </p>
            ) : (
              <div className="divide-y divide-parchment-border rounded-lg border border-parchment-border bg-paper dark:divide-dark-border dark:border-dark-border dark:bg-espresso">
                {bookmarkedPairs.map(({ scripture, shloka }) => (
                  <button
                    key={shloka.id}
                    type="button"
                    onClick={() => onOpenShloka(scripture.id, shloka.id)}
                    className="fade-settle flex w-full cursor-pointer items-center justify-between gap-4 p-4 text-left hover:bg-vellum/40 dark:hover:bg-walnut/40"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-xs text-maroon dark:text-gold-soft">
                        <Bookmark className="h-3 w-3 fill-current" aria-hidden="true" />
                        {formatVerseReference(scripture.title, shloka)}
                      </p>
                      <p className="font-devanagari mt-1 truncate text-base text-ink dark:text-parchment-text">
                        {shloka.lines[0]}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-sepia dark:text-sand-muted" />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
              Playback History
            </h2>
            {state.playbackHistory.length === 0 ? (
              <p className="rounded-lg border border-parchment-border bg-paper p-5 text-sm text-sepia dark:border-dark-border dark:bg-espresso dark:text-sand-muted">
                No audio played yet.
              </p>
            ) : (
              <div className="divide-y divide-parchment-border rounded-lg border border-parchment-border bg-paper dark:divide-dark-border dark:border-dark-border dark:bg-espresso">
                {state.playbackHistory.slice(0, 8).map((item) => (
                  <div key={item.id} className="px-4 py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink dark:text-parchment-text">
                        {item.scriptureTitle} {item.verseLabel}
                      </span>
                      <span className="text-sepia tabular-nums dark:text-sand-muted">
                        {formatRelativeTime(item.playedAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sepia tabular-nums dark:text-sand-muted">
                      {item.recitationStyle.replace('_', ' ')} · {item.rate}× ·{' '}
                      {item.sourceKind === 'verified_recording'
                        ? 'Verified recording'
                        : item.sourceKind === 'browser_fallback'
                        ? 'Browser fallback'
                        : 'AI TTS'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
