import {
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';

interface AudioPlayerBarProps {
  visible: boolean;
  isLoading: boolean;
  isPlaying: boolean;
  isPaused: boolean;
  repeat: boolean;
  rate: number;
  activeLabel: string;
  honestyLabel: string;
  error: string | null;
  currentTime: number;
  duration: number;
  onPlayPause: () => void;
  onReplay: () => void;
  onToggleRepeat: () => void;
  onChangeRate: (rate: number) => void;
  onPrev?: () => void;
  onNext?: () => void;
  onSeek: (seconds: number) => void;
  onClose: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function AudioPlayerBar({
  visible,
  isLoading,
  isPlaying,
  repeat,
  rate,
  activeLabel,
  honestyLabel,
  error,
  currentTime,
  duration,
  onPlayPause,
  onReplay,
  onToggleRepeat,
  onChangeRate,
  onPrev,
  onNext,
  onSeek,
  onClose,
}: AudioPlayerBarProps) {
  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Audio playback bar"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-parchment-border bg-paper/95 backdrop-blur-sm dark:border-dark-border dark:bg-espresso/95"
    >
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-ink dark:text-parchment-text">
              {activeLabel || 'Recitation'}
            </span>
            {error && (
              <span className="truncate text-xs text-maroon dark:text-crimson-soft">
                · {error}
              </span>
            )}
          </div>
          <p className="truncate text-xs text-sepia dark:text-sand-muted">
            {isLoading ? 'Preparing audio recitation…' : honestyLabel || 'Ready'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {onPrev && (
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous shloka"
              className="fade-settle inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-ink hover:bg-vellum dark:text-parchment-text dark:hover:bg-walnut"
            >
              <SkipBack className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onPlayPause}
            aria-label={isPlaying ? 'Pause playback' : 'Play or resume playback'}
            className="fade-settle inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-maroon text-ivory hover:bg-maroon-hover dark:bg-crimson-soft dark:text-obsidian"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 translate-x-[1px]" />
            )}
          </button>

          {onNext && (
            <button
              type="button"
              onClick={onNext}
              aria-label="Next shloka"
              className="fade-settle inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-ink hover:bg-vellum dark:text-parchment-text dark:hover:bg-walnut"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onReplay}
            aria-label="Replay current verse"
            className="fade-settle hidden h-9 w-9 cursor-pointer items-center justify-center rounded-md text-sepia hover:bg-vellum hover:text-ink dark:text-sand-muted dark:hover:bg-walnut dark:hover:text-parchment-text sm:inline-flex"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleRepeat}
            aria-label={repeat ? 'Disable repeat' : 'Enable repeat'}
            aria-pressed={repeat}
            className={`fade-settle hidden h-9 w-9 cursor-pointer items-center justify-center rounded-md sm:inline-flex ${
              repeat
                ? 'bg-maroon/12 text-maroon dark:bg-gold-soft/20 dark:text-gold-soft'
                : 'text-sepia hover:bg-vellum hover:text-ink dark:text-sand-muted dark:hover:bg-walnut dark:hover:text-parchment-text'
            }`}
          >
            <Repeat className="h-4 w-4" />
          </button>

          <label className="hidden items-center gap-1.5 text-xs text-sepia dark:text-sand-muted md:inline-flex">
            <span className="sr-only">Playback speed</span>
            <select
              value={String(rate)}
              onChange={(e) => onChangeRate(Number(e.target.value))}
              className="cursor-pointer rounded-md border border-parchment-border bg-ivory px-2 py-1 text-xs font-medium text-ink tabular-nums dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
            >
              <option value="0.65">0.65× Slow</option>
              <option value="0.85">0.85× Study</option>
              <option value="1">1.0× Normal</option>
              <option value="1.15">1.15× Brisk</option>
            </select>
          </label>

          {duration > 0 && (
            <div className="hidden items-center gap-2 lg:flex">
              <span className="font-mono text-[11px] text-sepia tabular-nums dark:text-sand-muted">
                {formatTime(currentTime)}
              </span>
              <input
                type="range"
                aria-label="Audio progress"
                min={0}
                max={duration}
                step={0.1}
                value={currentTime}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="h-1 w-24 cursor-pointer accent-maroon dark:accent-gold-soft"
              />
              <span className="font-mono text-[11px] text-sepia tabular-nums dark:text-sand-muted">
                {formatTime(duration)}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close audio bar"
            className="fade-settle inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-sepia hover:bg-vellum hover:text-ink dark:text-sand-muted dark:hover:bg-walnut dark:hover:text-parchment-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
