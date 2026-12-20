import {
  ArrowRight,
  BookOpen,
  Mic,
  Pause,
  Play,
  Upload,
} from 'lucide-react';
import type { AppStatePayload, Scripture, Shloka } from '../types/shloka';
import {
  computeProgressSummary,
  formatRelativeTime,
  formatVerseReference,
} from '../utils/sanskrit';
import type { NavPage } from './Header';

const HERO_IMAGE = '/src/assets/images/hero_sanskrit_manuscript_1797743387718.jpg';
const LIBRARY_IMAGE = '/src/assets/images/library_scripture_volumes_1797743388938.jpg';
const PRACTICE_IMAGE = '/src/assets/images/practice_acoustic_study_1797743387722.jpg';

interface HomeViewProps {
  state: AppStatePayload;
  featuredScripture: Scripture;
  featuredShloka: Shloka;
  isPlayingFeatured: boolean;
  onPlayShloka: (scripture: Scripture, shloka: Shloka, slow?: boolean) => void;
  onPauseAudio: () => void;
  onOpenShloka: (scriptureId: string, shlokaId: string, targetPage?: NavPage) => void;
  onNavigate: (page: NavPage) => void;
  onOpenUpload: () => void;
}

export function HomeView({
  state,
  featuredScripture,
  featuredShloka,
  isPlayingFeatured,
  onPlayShloka,
  onPauseAudio,
  onOpenShloka,
  onNavigate,
  onOpenUpload,
}: HomeViewProps) {
  const studiedIds = state.progress
    .filter((p) => p.status === 'studied' || p.status === 'practiced')
    .map((p) => p.shlokaId);
  const summary = computeProgressSummary(state.scriptures, studiedIds);

  const findPair = (shlokaId: string) => {
    for (const scr of state.scriptures) {
      const sh = scr.shlokas.find((item) => item.id === shlokaId);
      if (sh) return { scripture: scr, shloka: sh };
    }
    return null;
  };

  const recentShlokas = state.recentShlokaIds
    .map(findPair)
    .filter((x): x is { scripture: Scripture; shloka: Shloka } => Boolean(x))
    .slice(0, 4);

  const recentScriptures = state.recentScriptureIds
    .map((id) => state.scriptures.find((s) => s.id === id))
    .filter((x): x is Scripture => Boolean(x))
    .slice(0, 3);

  const activePair = findPair(state.lastActive.shlokaId) ?? {
    scripture: featuredScripture,
    shloka: featuredShloka,
  };

  return (
    <div className="space-y-16">
      {/* Asymmetric 2-Column Editorial Hero */}
      <section className="grid items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-6 lg:col-span-7">
          <div>
            <p className="text-xs font-medium tracking-wide text-sepia dark:text-sand-muted">
              Shloka Vaani · Listen. Understand. Learn. Experience the Wisdom.
            </p>
            <h1 className="font-display mt-3 text-4xl font-semibold leading-[1.1] tracking-tight text-ink dark:text-parchment-text sm:text-5xl lg:text-[3.2rem]">
              Read, chant, and study Sanskrit with a patient teacher.
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-sepia dark:text-sand-muted">
              Upload your Sanskrit scriptures, hear measured line-by-line recitation, explore
              word-by-word meanings, and practice pronunciation grounded strictly in the verse
              before you.
            </p>
          </div>

          {/* Daily Shloka Feature */}
          <div className="rounded-lg border border-parchment-border bg-paper p-5 dark:border-dark-border dark:bg-espresso sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-sepia dark:text-sand-muted">
              <span>Daily Shloka · {formatVerseReference(featuredScripture.title, featuredShloka)}</span>
              <span>{featuredShloka.verificationStatus === 'verified' ? 'Verified Text' : 'Review Needed'}</span>
            </div>

            <div className="font-devanagari mt-4 space-y-0.5 text-xl font-medium text-ink dark:text-parchment-text sm:text-2xl">
              {featuredShloka.lines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>

            {state.settings.showTransliteration && featuredShloka.transliteration && (
              <p className="mt-3 whitespace-pre-line text-sm italic leading-relaxed text-sepia dark:text-sand-muted">
                {featuredShloka.transliteration}
              </p>
            )}

            <p className="mt-4 border-t border-parchment-border pt-3.5 text-sm leading-relaxed text-ink dark:border-dark-border dark:text-parchment-text">
              {featuredShloka.translation}
            </p>
            <p className="mt-1.5 text-xs text-sepia dark:text-sand-muted">
              Source: {featuredShloka.translationSource}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  isPlayingFeatured
                    ? onPauseAudio()
                    : onPlayShloka(featuredScripture, featuredShloka, false)
                }
                className="fade-settle inline-flex cursor-pointer items-center gap-2 rounded-md bg-maroon px-4 py-2.5 text-xs font-semibold text-ivory hover:bg-maroon-hover dark:bg-crimson-soft dark:text-obsidian"
              >
                {isPlayingFeatured ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    Pause Recitation
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Listen to Shloka
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onOpenShloka(featuredScripture.id, featuredShloka.id, 'reader')}
                className="fade-settle inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-parchment-border bg-ivory px-4 py-2.5 text-xs font-medium text-ink hover:border-maroon/40 dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
              >
                Open in Reader
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onOpenShloka(featuredScripture.id, featuredShloka.id, 'teacher')}
                className="fade-settle cursor-pointer px-2 py-2 text-xs font-medium text-maroon hover:underline dark:text-gold-soft"
              >
                Ask the Teacher
              </button>
            </div>
          </div>
        </div>

        {/* Hero Visual Frame */}
        <figure className="flex flex-col lg:col-span-5">
          <div className="relative min-h-[300px] flex-1 overflow-hidden rounded-lg border border-parchment-border bg-vellum dark:border-dark-border dark:bg-walnut">
            <img
              src={HERO_IMAGE}
              alt="Antique Sanskrit palm-leaf manuscript bound with maroon silk cord beside a brass oil lamp on ivory linen"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-[80%_center]"
            />
          </div>
          <figcaption className="mt-2.5 text-xs italic text-sepia dark:text-sand-muted">
            Archival palm-leaf folio study — preserving original Devanagari script alongside
            transliteration and attributed commentary.
          </figcaption>
        </figure>
      </section>

      {/* Full-Width 4-Column Study Summary Strip */}
      <section
        aria-label="Learning progress summary"
        className="grid grid-cols-2 gap-6 border-y border-parchment-border py-6 dark:border-dark-border md:grid-cols-4"
      >
        <div>
          <p className="text-xs text-sepia dark:text-sand-muted">Scriptures</p>
          <p className="font-display mt-1 text-3xl font-semibold text-ink tabular-nums dark:text-parchment-text">
            {state.scriptures.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-sepia dark:text-sand-muted">Total Verses</p>
          <p className="font-display mt-1 text-3xl font-semibold text-ink tabular-nums dark:text-parchment-text">
            {summary.totalShlokas}
          </p>
        </div>
        <div>
          <p className="text-xs text-sepia dark:text-sand-muted">Studied</p>
          <p className="font-display mt-1 text-3xl font-semibold text-maroon tabular-nums dark:text-gold-soft">
            {summary.studiedCount}
            <span className="ml-2 font-sans text-xs font-medium text-sepia dark:text-sand-muted">
              ({summary.percentage}%)
            </span>
          </p>
        </div>
        <div>
          <p className="text-xs text-sepia dark:text-sand-muted">Bookmarked</p>
          <p className="font-display mt-1 text-3xl font-semibold text-ink tabular-nums dark:text-parchment-text">
            {state.bookmarks.length}
          </p>
        </div>
      </section>

      {/* Continue Learning + Study Pathways */}
      <section className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-display text-3xl font-semibold text-ink dark:text-parchment-text">
              Continue Learning
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="cursor-pointer text-xs font-medium text-maroon hover:underline dark:text-gold-soft"
            >
              View full library
            </button>
          </div>

          {/* Resume Card */}
          <div className="rounded-lg border border-parchment-border bg-paper p-5 dark:border-dark-border dark:bg-espresso">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-sepia dark:text-sand-muted">
                  Last active · {formatVerseReference(activePair.scripture.title, activePair.shloka)}
                </p>
                <p className="font-devanagari mt-2 truncate text-lg text-ink dark:text-parchment-text">
                  {activePair.shloka.lines[0]}
                </p>
                <p className="mt-1 line-clamp-2 text-sm text-sepia dark:text-sand-muted">
                  {activePair.shloka.translation}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenShloka(activePair.scripture.id, activePair.shloka.id, 'reader')}
                className="fade-settle shrink-0 cursor-pointer rounded-md bg-maroon px-4 py-2 text-xs font-semibold text-ivory hover:bg-maroon-hover dark:bg-crimson-soft dark:text-obsidian"
              >
                Resume
              </button>
            </div>
          </div>

          {/* Recently Studied Shlokas */}
          <div>
            <h3 className="text-sm font-semibold text-ink dark:text-parchment-text">
              Recently Studied Shlokas
            </h3>
            <div className="mt-3 divide-y divide-parchment-border border-y border-parchment-border dark:divide-dark-border dark:border-dark-border">
              {recentShlokas.map(({ scripture, shloka }) => (
                <button
                  key={shloka.id}
                  type="button"
                  onClick={() => onOpenShloka(scripture.id, shloka.id, 'reader')}
                  className="fade-settle flex w-full cursor-pointer items-center justify-between gap-4 py-3.5 text-left hover:bg-vellum/45 dark:hover:bg-walnut/40"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-sepia dark:text-sand-muted">
                      {formatVerseReference(scripture.title, shloka)}
                    </p>
                    <p className="font-devanagari mt-0.5 truncate text-base text-ink dark:text-parchment-text">
                      {shloka.lines[0]}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-sepia dark:text-sand-muted" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Editorial Pathway Cards */}
        <div className="space-y-6 lg:col-span-5">
          <div className="overflow-hidden rounded-lg border border-parchment-border bg-paper dark:border-dark-border dark:bg-espresso">
            <div className="aspect-[16/9] overflow-hidden bg-vellum dark:bg-walnut">
              <img
                src={LIBRARY_IMAGE}
                alt="Cloth-bound classical Indian scripture volumes stacked on a teak wood desk"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="p-5">
              <h3 className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
                Scripture Library
              </h3>
              <p className="mt-1.5 text-sm text-sepia dark:text-sand-muted">
                Import PDFs, Word documents, plain text, or scanned pages with OCR review before
                adding to your archive.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="fade-settle inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-maroon/40 px-3.5 py-2 text-xs font-semibold text-maroon hover:bg-maroon/5 dark:border-gold-soft/45 dark:text-gold-soft"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload Scripture
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('library')}
                  className="fade-settle inline-flex cursor-pointer items-center gap-1.5 px-2 py-2 text-xs font-medium text-ink hover:underline dark:text-parchment-text"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  Browse {state.scriptures.length} texts
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-parchment-border bg-paper dark:border-dark-border dark:bg-espresso">
            <div className="aspect-[16/9] overflow-hidden bg-vellum dark:bg-walnut">
              <img
                src={PRACTICE_IMAGE}
                alt="Quiet classical study nook with tanpura, brass bell, and wooden bookstand"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="p-5">
              <h3 className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
                Pronunciation Practice
              </h3>
              <p className="mt-1.5 text-sm text-sepia dark:text-sand-muted">
                Listen word by word at slow speed, record your recitation, and compare with
                honest articulation guidance.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('practice')}
                className="fade-settle mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-parchment-border bg-ivory px-3.5 py-2 text-xs font-semibold text-ink hover:border-maroon/40 dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
              >
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                Start Practice
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Recently Opened Scriptures & Recently Played Audio */}
      <section className="grid gap-10 border-t border-parchment-border pt-12 dark:border-dark-border md:grid-cols-2">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
            Recently Opened Scriptures
          </h2>
          <div className="mt-4 divide-y divide-parchment-border border-y border-parchment-border dark:divide-dark-border dark:border-dark-border">
            {recentScriptures.map((scr) => (
              <div
                key={scr.id}
                className="flex items-center justify-between gap-4 py-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink dark:text-parchment-text">
                    {scr.title}
                  </p>
                  <p className="mt-0.5 text-xs text-sepia dark:text-sand-muted">
                    {scr.category} · {scr.shlokas.length}{' '}
                    {scr.shlokas.length === 1 ? 'verse' : 'verses'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (scr.shlokas[0]) {
                      onOpenShloka(scr.id, scr.shlokas[0].id, 'reader');
                    }
                  }}
                  className="shrink-0 cursor-pointer text-xs font-medium text-maroon hover:underline dark:text-gold-soft"
                >
                  Open
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
            Recently Played Audio
          </h2>
          {state.playbackHistory.length === 0 ? (
            <p className="mt-4 text-sm text-sepia dark:text-sand-muted">
              No recitations played yet. Listen to a verse to begin your listening history.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-parchment-border border-y border-parchment-border dark:divide-dark-border dark:border-dark-border">
              {state.playbackHistory.slice(0, 4).map((item) => {
                const pair = findPair(item.shlokaId);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 py-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink dark:text-parchment-text">
                        {item.scriptureTitle} {item.verseLabel}
                      </p>
                      <p className="mt-0.5 text-xs text-sepia tabular-nums dark:text-sand-muted">
                        {item.recitationStyle.replace('_', ' ')} · {item.rate}× ·{' '}
                        {formatRelativeTime(item.playedAt)}
                      </p>
                    </div>
                    {pair && (
                      <button
                        type="button"
                        aria-label={`Replay ${item.scriptureTitle} ${item.verseLabel}`}
                        onClick={() => onPlayShloka(pair.scripture, pair.shloka, item.rate < 0.8)}
                        className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-parchment-border text-maroon hover:bg-vellum dark:border-dark-border dark:text-gold-soft dark:hover:bg-walnut"
                      >
                        <Play className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
