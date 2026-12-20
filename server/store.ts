import fs from 'fs';
import path from 'path';
import type {
  AppStatePayload,
  ChatMessage,
  LearningProgressItem,
  PlaybackHistoryItem,
  Scripture,
  Shloka,
  UserSettings,
} from '../src/types/shloka';
import { INITIAL_STATE } from './seed';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

export class ScriptureStore {
  private state: AppStatePayload;

  constructor() {
    this.state = this.load();
  }

  private load(): AppStatePayload {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<AppStatePayload>;
        if (parsed && Array.isArray(parsed.scriptures) && parsed.scriptures.length > 0) {
          return {
            ...INITIAL_STATE,
            ...parsed,
            settings: { ...INITIAL_STATE.settings, ...(parsed.settings ?? {}) },
            audioProviderInfo: INITIAL_STATE.audioProviderInfo,
          };
        }
      }
    } catch (err) {
      console.error('Failed to read data/store.json; initializing defaults:', err);
    }

    const cloned = structuredClone(INITIAL_STATE);
    this.persist(cloned);
    return cloned;
  }

  private persist(nextState: AppStatePayload): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tempPath = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tempPath, JSON.stringify(nextState, null, 2), 'utf-8');
      fs.renameSync(tempPath, STORE_PATH);
    } catch (err) {
      console.error('Failed to persist data/store.json:', err);
    }
  }

  getState(): AppStatePayload {
    return this.state;
  }

  findShloka(shlokaId: string): { scripture: Scripture; shloka: Shloka } | null {
    for (const scripture of this.state.scriptures) {
      const shloka = scripture.shlokas.find((s) => s.id === shlokaId);
      if (shloka) return { scripture, shloka };
    }
    return null;
  }

  addScripture(scripture: Scripture): Scripture {
    this.state.scriptures.unshift(scripture);
    this.state.recentScriptureIds = [
      scripture.id,
      ...this.state.recentScriptureIds.filter((id) => id !== scripture.id),
    ].slice(0, 8);
    if (scripture.shlokas[0]) {
      this.state.recentShlokaIds = [
        scripture.shlokas[0].id,
        ...this.state.recentShlokaIds.filter((id) => id !== scripture.shlokas[0].id),
      ].slice(0, 12);
    }
    this.persist(this.state);
    return scripture;
  }

  renameScripture(id: string, title: string): Scripture | null {
    const found = this.state.scriptures.find((s) => s.id === id);
    if (!found) return null;
    found.title = title.trim();
    found.updatedAt = new Date().toISOString();
    this.persist(this.state);
    return found;
  }

  deleteScripture(id: string): boolean {
    const idx = this.state.scriptures.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    const removed = this.state.scriptures[idx];
    const removedShlokaIds = new Set(removed.shlokas.map((sh) => sh.id));
    this.state.scriptures.splice(idx, 1);
    this.state.bookmarks = this.state.bookmarks.filter((bid) => !removedShlokaIds.has(bid));
    this.state.progress = this.state.progress.filter((p) => p.scriptureId !== id);
    this.state.recentScriptureIds = this.state.recentScriptureIds.filter((sid) => sid !== id);
    this.state.recentShlokaIds = this.state.recentShlokaIds.filter(
      (sid) => !removedShlokaIds.has(sid)
    );
    if (this.state.lastActive.scriptureId === id && this.state.scriptures[0]) {
      this.state.lastActive = {
        scriptureId: this.state.scriptures[0].id,
        shlokaId: this.state.scriptures[0].shlokas[0]?.id ?? '',
      };
    }
    this.persist(this.state);
    return true;
  }

  updateShloka(shlokaId: string, patch: Partial<Shloka>): Shloka | null {
    const match = this.findShloka(shlokaId);
    if (!match) return null;
    Object.assign(match.shloka, patch, { updatedAt: new Date().toISOString() });
    match.scripture.updatedAt = new Date().toISOString();
    this.persist(this.state);
    return match.shloka;
  }

  toggleBookmark(shlokaId: string): string[] {
    if (this.state.bookmarks.includes(shlokaId)) {
      this.state.bookmarks = this.state.bookmarks.filter((id) => id !== shlokaId);
    } else {
      this.state.bookmarks.unshift(shlokaId);
    }
    this.persist(this.state);
    return this.state.bookmarks;
  }

  recordProgress(item: Omit<LearningProgressItem, 'lastStudiedAt'>): LearningProgressItem[] {
    const now = new Date().toISOString();
    const existing = this.state.progress.find((p) => p.shlokaId === item.shlokaId);
    if (existing) {
      existing.status = item.status;
      existing.playCount = Math.max(existing.playCount, item.playCount);
      existing.lastStudiedAt = now;
    } else {
      this.state.progress.unshift({ ...item, lastStudiedAt: now });
    }
    this.state.lastActive = {
      scriptureId: item.scriptureId,
      shlokaId: item.shlokaId,
    };
    this.state.recentShlokaIds = [
      item.shlokaId,
      ...this.state.recentShlokaIds.filter((id) => id !== item.shlokaId),
    ].slice(0, 12);
    this.state.recentScriptureIds = [
      item.scriptureId,
      ...this.state.recentScriptureIds.filter((id) => id !== item.scriptureId),
    ].slice(0, 8);
    this.persist(this.state);
    return this.state.progress;
  }

  recordPlayback(item: Omit<PlaybackHistoryItem, 'id' | 'playedAt'>): PlaybackHistoryItem[] {
    const entry: PlaybackHistoryItem = {
      ...item,
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      playedAt: new Date().toISOString(),
    };
    this.state.playbackHistory = [entry, ...this.state.playbackHistory].slice(0, 30);
    const existingProgress = this.state.progress.find((p) => p.shlokaId === item.shlokaId);
    if (existingProgress) {
      existingProgress.playCount += 1;
      existingProgress.lastStudiedAt = entry.playedAt;
    }
    this.persist(this.state);
    return this.state.playbackHistory;
  }

  appendConversation(sessionKey: string, messages: ChatMessage[]): ChatMessage[] {
    const current = this.state.conversations[sessionKey] ?? [];
    const next = [...current, ...messages].slice(-60);
    this.state.conversations[sessionKey] = next;
    this.persist(this.state);
    return next;
  }

  clearConversation(sessionKey: string): void {
    delete this.state.conversations[sessionKey];
    this.persist(this.state);
  }

  updateSettings(patch: Partial<UserSettings>): UserSettings {
    this.state.settings = {
      ...this.state.settings,
      ...patch,
    };
    this.persist(this.state);
    return this.state.settings;
  }
}
