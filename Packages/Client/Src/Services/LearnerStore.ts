/**
 * Application store: loads the content pack and event log, keeps the learner state in sync, and persists settings.
 */
import { markRaw, reactive } from 'vue';
import { ContentIndex, ExperimentAssigner, LearnerModelUpdater, LearnerStateView, MODEL_CONFIG_DEFAULT, createLearnerState, exportEventsToCsv, formatLocalTimestamp, toDayIndex, type ContentPack, type EventContext, type LearnerState, type LearningEvent, type Lexeme } from '@learnthai/core';
import { AudioPlayer } from './AudioPlayer.ts';
import { loadLatestPack } from './ContentPackLoader.ts';
import { createId } from './IdFactory.ts';
import { LocalDatabase } from './LocalDatabase.ts';

/** App version reported in events. */
export const APP_VERSION = '0.1.0';

/** User settings. */
export interface AppSettings {
  /** Stable local learner id. */
  learnerId: string;
  /** Default session length. */
  budgetMinutes: number;
  /** UI language. */
  uiLanguage: 'en' | 'ja';
  /** Language of word meanings. */
  meaningLanguage: 'ja' | 'en';
  /** Speaker gender for polite particles (ครับ / ค่ะ). */
  politeParticle: 'khrap' | 'kha' | 'unset';
}

/** Default settings (UI in English, meanings in Japanese for the target learners). */
export function createDefaultSettings(): AppSettings {
  return { learnerId: `local-${createId().slice(0, 8)}`, budgetMinutes: 20, uiLanguage: 'en', meaningLanguage: 'ja', politeParticle: 'unset' };
}

/** Central store. */
export class LearnerStore {
  /** Reactive UI-facing fields. */
  readonly ui = reactive({ status: 'loading' as 'loading' | 'ready' | 'error', error: '', revision: 0, settings: createDefaultSettings(), packVersion: '', eventCount: 0 });
  private readonly _db: LocalDatabase;
  private readonly _updater = markRaw(new LearnerModelUpdater(MODEL_CONFIG_DEFAULT));
  private _events: LearningEvent[] = [];
  private _state: LearnerState = createLearnerState();
  private _index: ContentIndex | null = null;
  private _assigner: ExperimentAssigner | null = null;
  private _audio: AudioPlayer | null = null;

  /** Creates a store over a database (injectable for tests). */
  constructor(db: LocalDatabase = new LocalDatabase()) {
    this._db = markRaw(db);
    // the store itself stays non-reactive; only `ui` is reactive
    markRaw(this);
  }

  /** Loads settings, pack and events. */
  async initialize(loadPack: () => Promise<{ pack: ContentPack; baseUrl: string }> = loadLatestPack): Promise<void> {
    try {
      const stored = await this._db.readSetting<AppSettings | null>('settings', null);
      this.ui.settings = { ...createDefaultSettings(), ...(stored ?? {}) };
      if (!stored) await this._db.writeSetting('settings', { ...this.ui.settings });
      const { pack, baseUrl } = await loadPack();
      this._index = markRaw(new ContentIndex(pack));
      this._assigner = markRaw(new ExperimentAssigner(pack.experiments, this.ui.settings.learnerId));
      const index = this._index;
      this._audio = markRaw(new AudioPlayer(baseUrl, (id) => index.speakerById.get(id)));
      this._events = await this._db.loadEvents();
      this._state = this._updater.rebuildState(this._events);
      this.ui.packVersion = pack.version;
      this.ui.eventCount = this._events.length;
      this.ui.status = 'ready';
    } catch (error) {
      this.ui.status = 'error';
      this.ui.error = (error as Error).message;
    }
  }

  /** Content index (throws before initialization). */
  get index(): ContentIndex {
    if (!this._index) throw new Error('Store not initialized');
    return this._index;
  }

  /** Audio player (throws before initialization). */
  get audio(): AudioPlayer {
    if (!this._audio) throw new Error('Store not initialized');
    return this._audio;
  }

  /** All events (read-only copy). */
  get events(): readonly LearningEvent[] {
    return this._events;
  }

  /** Creates a fresh query view of the current state; read `ui.revision` first to stay reactive. */
  createView(): LearnerStateView {
    return new LearnerStateView(this._state, this.index, MODEL_CONFIG_DEFAULT, this._assigner as ExperimentAssigner);
  }

  /** Current local time and day index. */
  readClock(): { now: Date; day: number } {
    const now = new Date();
    return { now, day: toDayIndex(this.formatTimestamp(now)) };
  }

  /** Formats a timestamp with the device's offset. */
  formatTimestamp(date: Date): string {
    return formatLocalTimestamp(date, -date.getTimezoneOffset());
  }

  /** Event context for a session. */
  createEventContext(sessionId: string, isAssessment: boolean): EventContext {
    return { learnerId: this.ui.settings.learnerId, sessionId, contentPackVersion: this.ui.packVersion, appVersion: APP_VERSION, isAssessment, createId, formatTimestamp: (date) => this.formatTimestamp(date) };
  }

  /** Persists and applies one event. */
  async recordEvent(source: LearningEvent): Promise<void> {
    // detach from any reactive proxies so IndexedDB can structured-clone it
    const event = JSON.parse(JSON.stringify(source)) as LearningEvent;
    this._events.push(event);
    this._updater.applyEvent(this._state, event);
    this.ui.eventCount = this._events.length;
    this.ui.revision += 1;
    await this._db.appendEvent(event);
  }

  /** Saves a production recording. */
  async saveRecording(lexemeId: string, sessionId: string, blob: Blob): Promise<void> {
    await this._db.recordings.add({ lexemeId, sessionId, createdAt: this.formatTimestamp(new Date()), blob, mimeType: blob.type });
  }

  /** Counts saved recordings. */
  async countRecordings(): Promise<number> {
    return this._db.recordings.count();
  }

  /** Updates settings. */
  async updateSettings(patch: Partial<AppSettings>): Promise<void> {
    this.ui.settings = { ...this.ui.settings, ...patch };
    await this._db.writeSetting('settings', { ...this.ui.settings });
  }

  /** Meaning of a lexeme in the chosen language. */
  formatMeaning(lexeme: Lexeme): string {
    const sense = lexeme.senses[0];
    if (!sense) return '';
    return this.ui.settings.meaningLanguage === 'ja' ? sense.ja : sense.en;
  }

  /** Event log as JSON text. */
  exportEventsJson(): string {
    return JSON.stringify({ format: 'learnthai-events', version: 1, learnerId: this.ui.settings.learnerId, events: this._events }, null, 1);
  }

  /** Event log as CSV text. */
  exportEventsCsv(): string {
    return exportEventsToCsv(this._events);
  }

  /** Merges events from an export (deduplicated by id, ordered by timestamp) and rebuilds state. */
  async importEventsJson(text: string): Promise<number> {
    const parsed = JSON.parse(text) as { format?: string; events?: LearningEvent[] };
    if (parsed.format !== 'learnthai-events' || !Array.isArray(parsed.events)) throw new Error('Not a LearnThai event export');
    const known = new Set(this._events.map((event) => event.eventId));
    const added = parsed.events.filter((event) => !known.has(event.eventId));
    const merged = [...this._events, ...added].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
    await this._db.replaceEvents(merged);
    this._events = merged;
    this._state = this._updater.rebuildState(merged);
    this.ui.eventCount = merged.length;
    this.ui.revision += 1;
    return added.length;
  }

  /** Deletes all learning data on this device (settings keep the learner id). */
  async resetLearningData(): Promise<void> {
    await this._db.replaceEvents([]);
    await this._db.recordings.clear();
    this._events = [];
    this._state = createLearnerState();
    this.ui.eventCount = 0;
    this.ui.revision += 1;
  }
}

let storeInstance: LearnerStore | null = null;

/** Returns the app-wide store. */
export function getLearnerStore(): LearnerStore {
  storeInstance ??= new LearnerStore();
  return storeInstance;
}

/** Replaces the app-wide store (tests). */
export function setLearnerStore(store: LearnerStore): void {
  storeInstance = store;
}
