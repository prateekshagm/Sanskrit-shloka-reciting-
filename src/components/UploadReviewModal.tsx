import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { api } from '../services/api';
import type {
  AppStatePayload,
  ExtractedVerseDraft,
  ProcessingStatus,
} from '../types/shloka';
import { parseRawTextIntoDraftVerses, validateUploadFile } from '../utils/sanskrit';

interface UploadReviewModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (state: AppStatePayload, newScriptureId: string) => void;
}

const STATUS_LABELS: Record<ProcessingStatus, string> = {
  uploading: 'Uploading document…',
  processing: 'Processing file structure…',
  extracting: 'Extracting Sanskrit text…',
  reviewing: 'Reviewing extracted text',
  ready: 'Ready in library',
  failed: 'Extraction failed',
};

export function UploadReviewModal({ open, onClose, onSaved }: UploadReviewModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'file' | 'paste'>('file');
  const [status, setStatus] = useState<ProcessingStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [fileName, setFileName] = useState('');
  const [fileFormat, setFileFormat] = useState('');
  const [title, setTitle] = useState('');
  const [sanskritTitle, setSanskritTitle] = useState('');
  const [category, setCategory] = useState('Uploaded Scripture');
  const [pastedText, setPastedText] = useState('');
  const [drafts, setDrafts] = useState<ExtractedVerseDraft[]>([]);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const resetAll = () => {
    setStatus(null);
    setError(null);
    setWarnings([]);
    setFileName('');
    setFileFormat('');
    setTitle('');
    setSanskritTitle('');
    setCategory('Uploaded Scripture');
    setPastedText('');
    setDrafts([]);
    setSaving(false);
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const processSelectedFile = async (file: File) => {
    setError(null);
    setWarnings([]);
    setDrafts([]);

    const check = validateUploadFile({ name: file.name, size: file.size, type: file.type });
    if (!check.ok) {
      setStatus('failed');
      setError(check.error || 'Unsupported file.');
      return;
    }

    setFileName(file.name);
    setFileFormat(check.extension.toUpperCase());
    setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());

    setStatus('uploading');
    await new Promise((r) => setTimeout(r, 150));
    setStatus('processing');
    await new Promise((r) => setTimeout(r, 150));
    setStatus('extracting');

    try {
      const result = await api.extractDocument(file);
      if (result.processingStatus === 'failed') {
        setStatus('failed');
        setError(result.error || 'Could not extract readable text from this file.');
        return;
      }
      setWarnings(result.warnings);
      setDrafts(result.drafts);
      setStatus('reviewing');
    } catch (err) {
      setStatus('failed');
      setError(
        err instanceof Error
          ? err.message
          : 'Document extraction failed. Please try another file.'
      );
    }
  };

  const handleParsePaste = () => {
    setError(null);
    const trimmed = pastedText.trim();
    if (!trimmed) {
      setError('Paste at least one Sanskrit verse before extracting.');
      return;
    }
    const parsed = parseRawTextIntoDraftVerses(trimmed);
    setFileName('Direct text input');
    setFileFormat('TEXT');
    setDrafts(
      parsed.map((d, i) => ({
        id: `paste-${Date.now()}-${i}`,
        ...d,
        transliteration: '',
        translation: '',
      }))
    );
    setWarnings([
      'Review line breaks, diacritics, and verse numbers before saving to your library.',
    ]);
    if (!title.trim()) {
      setTitle('Imported Sanskrit Verses');
    }
    setStatus('reviewing');
  };

  const updateDraft = (id: string, patch: Partial<ExtractedVerseDraft>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const addBlankDraft = () => {
    setDrafts((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        chapterNumber: prev[prev.length - 1]?.chapterNumber ?? 1,
        verseNumber: String(prev.length + 1),
        originalText: '',
        transliteration: '',
        translation: '',
        confidence: 'medium',
        notes: 'Manually added verse entry.',
      },
    ]);
  };

  const handleSave = async () => {
    setError(null);
    if (!title.trim()) {
      setError('Please enter a scripture title.');
      return;
    }
    const validDrafts = drafts.filter((d) => d.originalText.trim().length > 0);
    if (validDrafts.length === 0) {
      setError('Keep at least one non-empty Sanskrit verse before saving.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.createScripture({
        title: title.trim(),
        sanskritTitle: sanskritTitle.trim() || undefined,
        category: category.trim() || 'Uploaded Scripture',
        fileName,
        fileFormat,
        drafts: validDrafts.map((d) => ({
          chapterNumber: d.chapterNumber,
          verseNumber: d.verseNumber,
          originalText: d.originalText,
          transliteration: d.transliteration,
          translation: d.translation,
        })),
      });
      setStatus('ready');
      onSaved(res.state, res.scripture.id);
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save scripture.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/55 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-parchment-border bg-paper text-ink shadow-xl dark:border-dark-border dark:bg-espresso dark:text-parchment-text">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-parchment-border px-6 py-5 dark:border-dark-border">
          <div>
            <h2
              id="upload-modal-title"
              className="font-display text-2xl font-semibold text-ink dark:text-parchment-text"
            >
              Upload & Review Scripture
            </h2>
            <p className="mt-1 text-sm text-sepia dark:text-sand-muted">
              Supports PDF, DOCX, TXT, JPG, and PNG. Scanned pages run through OCR for your review
              before saving.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close upload dialog"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-sepia hover:bg-vellum hover:text-ink dark:text-sand-muted dark:hover:bg-walnut"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {status !== 'reviewing' && (
            <>
              <div className="mb-5 inline-flex rounded-md border border-parchment-border bg-vellum/60 p-1 dark:border-dark-border dark:bg-walnut">
                <button
                  type="button"
                  onClick={() => {
                    setMode('file');
                    setError(null);
                  }}
                  className={`fade-settle cursor-pointer rounded px-3.5 py-1.5 text-xs font-semibold ${
                    mode === 'file'
                      ? 'bg-paper text-maroon shadow-sm dark:bg-espresso dark:text-gold-soft'
                      : 'text-sepia hover:text-ink dark:text-sand-muted'
                  }`}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('paste');
                    setError(null);
                  }}
                  className={`fade-settle cursor-pointer rounded px-3.5 py-1.5 text-xs font-semibold ${
                    mode === 'paste'
                      ? 'bg-paper text-maroon shadow-sm dark:bg-espresso dark:text-gold-soft'
                      : 'text-sepia hover:text-ink dark:text-sand-muted'
                  }`}
                >
                  Paste Sanskrit Text
                </button>
              </div>

              {mode === 'file' ? (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dropped = e.dataTransfer.files?.[0];
                    if (dropped) void processSelectedFile(dropped);
                  }}
                  className="flex flex-col items-center justify-center rounded-lg border border-dashed border-maroon/35 bg-vellum/35 px-6 py-12 text-center dark:border-gold-soft/35 dark:bg-walnut/50"
                >
                  <Upload className="h-7 w-7 text-maroon dark:text-gold-soft" aria-hidden="true" />
                  <p className="mt-3 text-sm font-medium text-ink dark:text-parchment-text">
                    Drop a scripture document or scanned page here
                  </p>
                  <p className="mt-1 text-xs text-sepia dark:text-sand-muted">
                    PDF · DOC (conversion notice) · DOCX · TXT · JPG · PNG · Max 15 MB
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png"
                    className="sr-only"
                    aria-label="Choose scripture file"
                    onChange={(e) => {
                      const chosen = e.target.files?.[0];
                      if (chosen) void processSelectedFile(chosen);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={
                      status === 'uploading' ||
                      status === 'processing' ||
                      status === 'extracting'
                    }
                    className="fade-settle mt-5 cursor-pointer rounded-md bg-maroon px-5 py-2.5 text-xs font-semibold text-ivory hover:bg-maroon-hover disabled:opacity-60 dark:bg-crimson-soft dark:text-obsidian"
                  >
                    Choose File
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <label className="block">
                    <span className="text-xs font-semibold text-sepia dark:text-sand-muted">
                      Sanskrit Verses (separate verses with a blank line or double danda ॥)
                    </span>
                    <textarea
                      rows={6}
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      placeholder="ॐ सह नाववतु ।&#10;सह नौ भुनक्तु ।&#10;सह वीर्यं करवावहै ॥"
                      className="font-devanagari mt-2 w-full rounded-md border border-parchment-border bg-ivory p-3.5 text-base text-ink focus:border-maroon focus:outline-none dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleParsePaste}
                    className="fade-settle cursor-pointer rounded-md bg-maroon px-4 py-2 text-xs font-semibold text-ivory hover:bg-maroon-hover dark:bg-crimson-soft dark:text-obsidian"
                  >
                    Extract & Review Verses
                  </button>
                </div>
              )}

              {status && (status === 'uploading' || status === 'processing' || status === 'extracting') && (
                <div className="mt-5 flex items-center gap-3 rounded-md border border-parchment-border bg-ivory px-4 py-3 text-sm dark:border-dark-border dark:bg-walnut">
                  <Loader2 className="h-4 w-4 animate-spin text-maroon dark:text-gold-soft" />
                  <span>{STATUS_LABELS[status]}</span>
                </div>
              )}
            </>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-md border border-maroon/30 bg-maroon/5 px-4 py-3 text-sm text-maroon dark:border-crimson-soft/40 dark:bg-crimson-soft/10 dark:text-crimson-soft"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {status === 'reviewing' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-parchment-border pb-3 text-xs text-sepia dark:border-dark-border dark:text-sand-muted">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-saffron dark:text-amber-soft" />
                  <span>
                    Status: Reviewing extracted text · {fileName} ({fileFormat}) · {drafts.length}{' '}
                    {drafts.length === 1 ? 'verse' : 'verses'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={resetAll}
                  className="cursor-pointer font-medium text-maroon hover:underline dark:text-gold-soft"
                >
                  Choose different file
                </button>
              </div>

              {warnings.length > 0 && (
                <div className="rounded-md border border-saffron/30 bg-saffron/5 px-4 py-3 text-xs leading-relaxed text-ink dark:border-amber-soft/30 dark:bg-amber-soft/10 dark:text-parchment-text">
                  {warnings.map((w, idx) => (
                    <p key={idx}>{w}</p>
                  ))}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block sm:col-span-2">
                  <span className="text-xs font-medium text-sepia dark:text-sand-muted">
                    Scripture Title
                  </span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Katha Upanishad Selection"
                    className="mt-1.5 w-full rounded-md border border-parchment-border bg-ivory px-3 py-2 text-sm text-ink focus:border-maroon focus:outline-none dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-sepia dark:text-sand-muted">
                    Category
                  </span>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-parchment-border bg-ivory px-3 py-2 text-sm text-ink focus:border-maroon focus:outline-none dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-sepia dark:text-sand-muted">
                  Sanskrit Title (optional)
                </span>
                <input
                  type="text"
                  value={sanskritTitle}
                  onChange={(e) => setSanskritTitle(e.target.value)}
                  placeholder="कठोपनिषद्"
                  className="font-devanagari mt-1.5 w-full rounded-md border border-parchment-border bg-ivory px-3 py-2 text-sm text-ink focus:border-maroon focus:outline-none dark:border-dark-border dark:bg-walnut dark:text-parchment-text"
                />
              </label>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink dark:text-parchment-text">
                    Proofread Extracted Verses
                  </h3>
                  <button
                    type="button"
                    onClick={addBlankDraft}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-maroon hover:underline dark:text-gold-soft"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add verse
                  </button>
                </div>

                {drafts.map((draft, idx) => (
                  <div
                    key={draft.id}
                    className="space-y-3 rounded-md border border-parchment-border bg-ivory p-4 dark:border-dark-border dark:bg-walnut/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-sepia dark:text-sand-muted">
                      <div className="flex items-center gap-2">
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="font-medium text-ink dark:text-parchment-text">
                          Entry {idx + 1}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Extraction confidence: {draft.confidence}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeDraft(draft.id)}
                        aria-label={`Remove verse entry ${idx + 1}`}
                        className="inline-flex cursor-pointer items-center gap-1 text-sepia hover:text-maroon dark:text-sand-muted dark:hover:text-crimson-soft"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-[11px] text-sepia dark:text-sand-muted">
                          Chapter
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={draft.chapterNumber}
                          onChange={(e) =>
                            updateDraft(draft.id, {
                              chapterNumber: Number.parseInt(e.target.value, 10) || 0,
                            })
                          }
                          className="mt-1 w-full rounded border border-parchment-border bg-paper px-2.5 py-1.5 text-xs tabular-nums dark:border-dark-border dark:bg-espresso"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-sepia dark:text-sand-muted">
                          Verse Number
                        </span>
                        <input
                          type="text"
                          value={draft.verseNumber}
                          onChange={(e) => updateDraft(draft.id, { verseNumber: e.target.value })}
                          className="mt-1 w-full rounded border border-parchment-border bg-paper px-2.5 py-1.5 text-xs tabular-nums dark:border-dark-border dark:bg-espresso"
                        />
                      </label>
                    </div>

                    <label className="block">
                      <span className="text-[11px] text-sepia dark:text-sand-muted">
                        Original Sanskrit Text (Devanagari)
                      </span>
                      <textarea
                        rows={3}
                        value={draft.originalText}
                        onChange={(e) => updateDraft(draft.id, { originalText: e.target.value })}
                        className="font-devanagari mt-1 w-full rounded border border-parchment-border bg-paper p-2.5 text-base dark:border-dark-border dark:bg-espresso"
                      />
                    </label>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="text-[11px] text-sepia dark:text-sand-muted">
                          Transliteration (optional)
                        </span>
                        <textarea
                          rows={2}
                          value={draft.transliteration}
                          onChange={(e) =>
                            updateDraft(draft.id, { transliteration: e.target.value })
                          }
                          className="mt-1 w-full rounded border border-parchment-border bg-paper p-2 text-xs italic dark:border-dark-border dark:bg-espresso"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-sepia dark:text-sand-muted">
                          English Meaning (optional)
                        </span>
                        <textarea
                          rows={2}
                          value={draft.translation}
                          onChange={(e) => updateDraft(draft.id, { translation: e.target.value })}
                          className="mt-1 w-full rounded border border-parchment-border bg-paper p-2 text-xs dark:border-dark-border dark:bg-espresso"
                        />
                      </label>
                    </div>

                    {draft.notes && (
                      <p className="text-[11px] text-sepia dark:text-sand-muted">{draft.notes}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-parchment-border px-6 py-4 dark:border-dark-border">
          <button
            type="button"
            onClick={handleClose}
            className="fade-settle cursor-pointer rounded-md border border-parchment-border px-4 py-2 text-xs font-medium text-ink hover:bg-vellum dark:border-dark-border dark:text-parchment-text dark:hover:bg-walnut"
          >
            Cancel
          </button>
          {status === 'reviewing' && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="fade-settle inline-flex cursor-pointer items-center gap-2 rounded-md bg-maroon px-5 py-2 text-xs font-semibold text-ivory hover:bg-maroon-hover disabled:opacity-60 dark:bg-crimson-soft dark:text-obsidian"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Verified Scripture
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
