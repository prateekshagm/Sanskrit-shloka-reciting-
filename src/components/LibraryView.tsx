import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Pencil,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Scripture } from '../types/shloka';
import { formatVerseReference, searchShlokas } from '../utils/sanskrit';

interface LibraryViewProps {
  scriptures: Scripture[];
  bookmarks: string[];
  onOpenShloka: (scriptureId: string, shlokaId: string) => void;
  onOpenUpload: () => void;
  onRenameScripture: (id: string, title: string) => Promise<void>;
  onDeleteScripture: (id: string) => Promise<void>;
}

type FilterMode = 'all' | 'seeded' | 'uploaded' | 'bookmarked';

export function LibraryView({
  scriptures,
  bookmarks,
  onOpenShloka,
  onOpenUpload,
  onRenameScripture,
  onDeleteScripture,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [expandedId, setExpandedId] = useState<string | null>(scriptures[0]?.id ?? null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredScriptures = useMemo(() => {
    return scriptures.filter((scr) => {
      if (filter === 'seeded' && !scr.isSeeded) return false;
      if (filter === 'uploaded' && scr.isSeeded) return false;
      if (filter === 'bookmarked' && !scr.shlokas.some((sh) => bookmarks.includes(sh.id))) {
        return false;
      }
      return true;
    });
  }, [scriptures, filter, bookmarks]);

  const searchResults = useMemo(() => {
    if (!query.trim()) return [];
    return searchShlokas(filteredScriptures, query);
  }, [filteredScriptures, query]);

  const commitRename = async (id: string) => {
    const clean = editTitle.trim();
    if (!clean) {
      setActionError('Title cannot be empty.');
      return;
    }
    setActionError(null);
    try {
      await onRenameScripture(id, clean);
      setEditingId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Rename failed.');
    }
  };

  const commitDelete = async (id: string) => {
    setActionError(null);
    try {
      await onDeleteScripture(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-parchment-border pb-6 dark:border-dark-border sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-4xl font-semibold text-ink dark:text-parchment-text">
            Scripture Library
          </h1>
          <p className="mt-1.5 text-sm text-sepia dark:text-sand-muted">
            Organize seeded classics and uploaded Sanskrit documents. Search across Devanagari,
            transliteration, or English meanings.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenUpload}
          className="fade-settle inline-flex shrink-0 cursor-pointer items-center gap-2 self-start rounded-md bg-maroon px-4 py-2.5 text-xs font-semibold text-ivory hover:bg-maroon-hover dark:bg-crimson-soft dark:text-obsidian sm:self-auto"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          Upload Scripture
        </button>
      </div>

      {/* Search & Interactive Filter Tabs */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <label className="relative block w-full max-w-md">
          <span className="sr-only">Search scriptures and shlokas</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-sepia dark:text-sand-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Sanskrit, transliteration, or meaning…"
            className="w-full rounded-md border border-parchment-border bg-paper py-2.5 pr-3 pl-9 text-sm text-ink placeholder:text-sepia/70 focus:border-maroon focus:outline-none dark:border-dark-border dark:bg-espresso dark:text-parchment-text dark:placeholder:text-sand-muted/70"
          />
        </label>

        <div
          role="tablist"
          aria-label="Filter scriptures"
          className="inline-flex w-fit items-center gap-1 rounded-md border border-parchment-border bg-vellum/60 p-1 dark:border-dark-border dark:bg-walnut"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'seeded', label: 'Seeded Classics' },
              { id: 'uploaded', label: 'Uploaded' },
              { id: 'bookmarked', label: 'Bookmarked' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`fade-settle cursor-pointer whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium ${
                filter === tab.id
                  ? 'bg-paper text-maroon shadow-sm dark:bg-espresso dark:text-gold-soft'
                  : 'text-sepia hover:text-ink dark:text-sand-muted dark:hover:text-parchment-text'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <p role="alert" className="text-sm text-maroon dark:text-crimson-soft">
          {actionError}
        </p>
      )}

      {/* Search Results View */}
      {query.trim() ? (
        <div className="space-y-4">
          <p className="text-xs text-sepia dark:text-sand-muted">
            {searchResults.length} matching {searchResults.length === 1 ? 'verse' : 'verses'} for “
            {query.trim()}”
          </p>
          {searchResults.length === 0 ? (
            <div className="rounded-lg border border-parchment-border bg-paper p-8 text-center dark:border-dark-border dark:bg-espresso">
              <p className="text-sm text-sepia dark:text-sand-muted">
                No verses matched your search. Try a Sanskrit word, IAST term, or English phrase.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-parchment-border rounded-lg border border-parchment-border bg-paper dark:divide-dark-border dark:border-dark-border dark:bg-espresso">
              {searchResults.map(({ scripture, shloka }) => (
                <button
                  key={shloka.id}
                  type="button"
                  onClick={() => onOpenShloka(scripture.id, shloka.id)}
                  className="fade-settle flex w-full cursor-pointer items-start justify-between gap-4 p-5 text-left hover:bg-vellum/40 dark:hover:bg-walnut/40"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-sepia dark:text-sand-muted">
                      {formatVerseReference(scripture.title, shloka)}
                    </p>
                    <p className="font-devanagari mt-1 text-lg text-ink dark:text-parchment-text">
                      {shloka.lines[0]}
                    </p>
                    <p className="mt-1 text-sm text-sepia dark:text-sand-muted">
                      {shloka.translation}
                    </p>
                  </div>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-sepia dark:text-sand-muted" />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : filteredScriptures.length === 0 ? (
        <div className="rounded-lg border border-parchment-border bg-paper p-10 text-center dark:border-dark-border dark:bg-espresso">
          <p className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
            No scriptures in this view
          </p>
          <p className="mt-2 text-sm text-sepia dark:text-sand-muted">
            {filter === 'uploaded'
              ? 'Upload a PDF, DOCX, TXT, or scanned manuscript page to add your own scripture.'
              : 'Try switching filters or bookmarking a verse inside the Reader.'}
          </p>
          {filter === 'uploaded' && (
            <button
              type="button"
              onClick={onOpenUpload}
              className="mt-5 cursor-pointer rounded-md bg-maroon px-4 py-2 text-xs font-semibold text-ivory dark:bg-crimson-soft dark:text-obsidian"
            >
              Upload Scripture
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredScriptures.map((scr) => {
            const isExpanded = expandedId === scr.id;
            const isEditing = editingId === scr.id;
            const isConfirmingDelete = confirmDeleteId === scr.id;

            return (
              <article
                key={scr.id}
                className="rounded-lg border border-parchment-border bg-paper dark:border-dark-border dark:bg-espresso"
              >
                <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="flex max-w-md items-center gap-2">
                        <input
                          type="text"
                          aria-label="Edit scripture title"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void commitRename(scr.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          className="w-full rounded border border-maroon/40 bg-ivory px-3 py-1.5 text-sm dark:border-gold-soft/40 dark:bg-walnut"
                        />
                        <button
                          type="button"
                          aria-label="Save new title"
                          onClick={() => void commitRename(scr.id)}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded bg-maroon text-ivory dark:bg-crimson-soft dark:text-obsidian"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel rename"
                          onClick={() => setEditingId(null)}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-parchment-border dark:border-dark-border"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-baseline gap-3">
                        <h2 className="font-display text-2xl font-semibold text-ink dark:text-parchment-text">
                          {scr.title}
                        </h2>
                        {scr.sanskritTitle && (
                          <span className="font-devanagari text-base text-maroon dark:text-gold-soft">
                            {scr.sanskritTitle}
                          </span>
                        )}
                      </div>
                    )}

                    <p className="mt-1 text-xs text-sepia dark:text-sand-muted">
                      {scr.category} · {scr.chapters.length}{' '}
                      {scr.chapters.length === 1 ? 'chapter' : 'chapters'} · {scr.shlokas.length}{' '}
                      {scr.shlokas.length === 1 ? 'verse' : 'verses'} · Status: {scr.processingStatus}
                      {scr.fileFormat ? ` · ${scr.fileFormat}` : ''}
                    </p>
                    <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-sepia dark:text-sand-muted">
                      {scr.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (scr.shlokas[0]) onOpenShloka(scr.id, scr.shlokas[0].id);
                      }}
                      className="fade-settle cursor-pointer rounded-md bg-maroon px-3.5 py-2 text-xs font-semibold text-ivory hover:bg-maroon-hover dark:bg-crimson-soft dark:text-obsidian"
                    >
                      Open
                    </button>

                    <button
                      type="button"
                      aria-label={`Toggle verse list for ${scr.title}`}
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedId(isExpanded ? null : scr.id)}
                      className="fade-settle inline-flex h-9 items-center gap-1 cursor-pointer rounded-md border border-parchment-border px-2.5 text-xs text-ink hover:bg-vellum dark:border-dark-border dark:text-parchment-text dark:hover:bg-walnut"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                      Verses
                    </button>

                    <button
                      type="button"
                      aria-label={`Rename ${scr.title}`}
                      onClick={() => {
                        setEditingId(scr.id);
                        setEditTitle(scr.title);
                        setConfirmDeleteId(null);
                      }}
                      className="fade-settle inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-parchment-border text-sepia hover:text-ink dark:border-dark-border dark:text-sand-muted dark:hover:text-parchment-text"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    {!isConfirmingDelete ? (
                      <button
                        type="button"
                        aria-label={`Delete ${scr.title}`}
                        onClick={() => setConfirmDeleteId(scr.id)}
                        className="fade-settle inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-parchment-border text-sepia hover:border-maroon/40 hover:text-maroon dark:border-dark-border dark:text-sand-muted dark:hover:text-crimson-soft"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 rounded-md border border-maroon/40 bg-maroon/5 px-2 py-1 text-xs dark:border-crimson-soft/40 dark:bg-crimson-soft/10">
                        <span className="text-maroon dark:text-crimson-soft">Delete?</span>
                        <button
                          type="button"
                          onClick={() => void commitDelete(scr.id)}
                          className="cursor-pointer font-semibold text-maroon underline dark:text-crimson-soft"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="cursor-pointer text-sepia dark:text-sand-muted"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-parchment-border px-6 py-3 dark:border-dark-border">
                    <div className="divide-y divide-parchment-border dark:divide-dark-border">
                      {scr.shlokas.map((sh) => {
                        const isBookmarked = bookmarks.includes(sh.id);
                        return (
                          <button
                            key={sh.id}
                            type="button"
                            onClick={() => onOpenShloka(scr.id, sh.id)}
                            className="fade-settle flex w-full cursor-pointer items-center justify-between gap-4 py-3 text-left hover:bg-vellum/35 dark:hover:bg-walnut/35"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-xs text-sepia tabular-nums dark:text-sand-muted">
                                <span>
                                  Ch. {sh.chapterNumber} · Verse {sh.verseNumber}
                                </span>
                                {isBookmarked && (
                                  <span className="inline-flex items-center gap-1 text-maroon dark:text-gold-soft">
                                    <Bookmark className="h-3 w-3 fill-current" aria-hidden="true" />
                                    Saved
                                  </span>
                                )}
                              </div>
                              <p className="font-devanagari mt-0.5 truncate text-base text-ink dark:text-parchment-text">
                                {sh.lines[0]}
                              </p>
                            </div>
                            <ArrowRight className="h-4 w-4 shrink-0 text-sepia dark:text-sand-muted" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
