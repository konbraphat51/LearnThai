/**
 * IndexedDB storage (Dexie): the event log, settings and production recordings stay on the device.
 */
import Dexie, { type Table } from 'dexie';
import type { LearningEvent } from '@learnthai/core';

/** Stored event row with an insertion sequence for stable ordering. */
export interface StoredEvent {
  /** Auto-increment sequence. */
  seq?: number;
  /** The event. */
  event: LearningEvent;
  /** Event id (indexed for de-duplication on import). */
  eventId: string;
}

/** Key-value setting row. */
export interface SettingRow {
  /** Setting key. */
  key: string;
  /** JSON value. */
  value: unknown;
}

/** A production recording kept for later blind rating. */
export interface RecordingRow {
  /** Auto-increment id. */
  id?: number;
  /** Lexeme read aloud. */
  lexemeId: string;
  /** Session id. */
  sessionId: string;
  /** ISO timestamp. */
  createdAt: string;
  /** Audio blob. */
  blob: Blob;
  /** MIME type. */
  mimeType: string;
}

/** Dexie database. */
export class LocalDatabase extends Dexie {
  /** Event log. */
  events!: Table<StoredEvent, number>;
  /** Settings. */
  settings!: Table<SettingRow, string>;
  /** Recordings. */
  recordings!: Table<RecordingRow, number>;

  /** Opens the database. */
  constructor(name = 'learnthai') {
    super(name);
    this.version(1).stores({ events: '++seq, &eventId', settings: '&key', recordings: '++id, lexemeId, sessionId' });
  }

  /** Loads all events in insertion order. */
  async loadEvents(): Promise<LearningEvent[]> {
    const rows = await this.events.orderBy('seq').toArray();
    return rows.map((row) => row.event);
  }

  /** Appends one event. */
  async appendEvent(event: LearningEvent): Promise<void> {
    await this.events.add({ event, eventId: event.eventId });
  }

  /** Replaces the whole log (used by import). */
  async replaceEvents(events: LearningEvent[]): Promise<void> {
    await this.transaction('rw', this.events, async () => {
      await this.events.clear();
      await this.events.bulkAdd(events.map((event) => ({ event, eventId: event.eventId })));
    });
  }

  /** Reads a setting. */
  async readSetting<T>(key: string, fallback: T): Promise<T> {
    const row = await this.settings.get(key);
    return row ? (row.value as T) : fallback;
  }

  /** Writes a setting. */
  async writeSetting(key: string, value: unknown): Promise<void> {
    await this.settings.put({ key, value });
  }
}
