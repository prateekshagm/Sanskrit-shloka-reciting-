import { Moon, Settings, Sun } from 'lucide-react';
import type { NavPage } from './Header';

interface FooterProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigate: (page: NavPage) => void;
}

export function Footer({ theme, onToggleTheme, onNavigate }: FooterProps) {
  return (
    <footer className="mt-16 border-t border-parchment-border bg-vellum/45 dark:border-dark-border dark:bg-espresso/70">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div>
          <p className="font-display text-xl font-semibold text-maroon dark:text-gold-soft">
            Shloka Vaani
          </p>
          <p className="mt-1 text-sm text-sepia dark:text-sand-muted">
            Listen. Understand. Learn. Experience the Wisdom.
          </p>
          <p className="mt-2 max-w-xl text-xs text-sepia dark:text-sand-muted">
            Original Sanskrit verses are kept distinct from transliteration, literal translation,
            and interpretive commentary. AI-synthesized audio is always labeled separately from
            recorded human chanting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="fade-settle inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-md border border-parchment-border bg-paper px-3.5 py-2 text-xs font-medium text-ink hover:border-maroon/40 dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            Settings & Bookmarks
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="fade-settle inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-md border border-parchment-border bg-paper px-3.5 py-2 text-xs font-medium text-ink hover:border-maroon/40 dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                Light Mode
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                Dark Mode
              </>
            )}
          </button>
        </div>
      </div>
    </footer>
  );
}
