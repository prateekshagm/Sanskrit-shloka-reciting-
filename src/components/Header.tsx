import { Menu, X } from 'lucide-react';
import { useState } from 'react';

export type NavPage = 'home' | 'library' | 'reader' | 'teacher' | 'practice' | 'settings';

interface HeaderProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  onOpenUpload: () => void;
}

const NAV_ITEMS: Array<{ id: NavPage; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'library', label: 'Library' },
  { id: 'reader', label: 'Reader' },
  { id: 'teacher', label: 'Teacher' },
  { id: 'practice', label: 'Practice' },
];

export function Header({ activePage, onNavigate, onOpenUpload }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (page: NavPage) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-parchment-border bg-ivory/95 backdrop-blur-sm dark:border-dark-border dark:bg-obsidian/95">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display cursor-pointer whitespace-nowrap shrink-0 text-2xl font-semibold tracking-tight text-maroon dark:text-gold-soft focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-maroon"
        >
          Shloka Vaani
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`fade-settle relative cursor-pointer whitespace-nowrap shrink-0 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-maroon ${
                  isActive
                    ? 'text-maroon dark:text-parchment-text'
                    : 'text-sepia hover:text-ink dark:text-sand-muted dark:hover:text-parchment-text'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[1px] h-[1.5px] bg-maroon dark:bg-gold-soft"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenUpload}
            className="fade-settle hidden cursor-pointer whitespace-nowrap shrink-0 rounded-md bg-maroon px-4 py-2 text-xs font-semibold text-ivory hover:bg-maroon-hover dark:bg-crimson-soft dark:text-obsidian dark:hover:bg-amber-soft sm:inline-flex"
          >
            Upload Scripture
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-parchment-border text-ink dark:border-dark-border dark:text-parchment-text md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-parchment-border bg-paper px-4 py-4 dark:border-dark-border dark:bg-espresso md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-md px-3 text-left text-sm font-medium ${
                    isActive
                      ? 'bg-vellum text-maroon dark:bg-walnut dark:text-gold-soft'
                      : 'text-ink hover:bg-vellum/60 dark:text-parchment-text dark:hover:bg-walnut/60'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleNav('settings')}
              className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-md px-3 text-left text-sm font-medium ${
                activePage === 'settings'
                  ? 'bg-vellum text-maroon dark:bg-walnut dark:text-gold-soft'
                  : 'text-ink hover:bg-vellum/60 dark:text-parchment-text dark:hover:bg-walnut/60'
              }`}
            >
              Settings & Bookmarks
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenUpload();
              }}
              className="mt-2 min-h-[44px] w-full cursor-pointer rounded-md bg-maroon px-4 text-sm font-semibold text-ivory hover:bg-maroon-hover dark:bg-crimson-soft dark:text-obsidian"
            >
              Upload Scripture
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
