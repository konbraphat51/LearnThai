/**
 * Flattens the event log to CSV for analysis in Python (one column per experiment condition).
 * @packageDocumentation
 */
import type { LearningEvent } from './LearningEvent.ts';

const BASE_COLUMNS = ['eventId', 'learnerId', 'sessionId', 'timestamp', 'module', 'kind', 'itemId', 'skillNodeIds', 'audioId', 'speakerId', 'options', 'response', 'correctResponse', 'correct', 'rtMs', 'hintUsed', 'selfRating', 'cardId', 'perceptionDimension', 'perceptionLevel', 'perceptionContrast', 'perceptionTarget', 'perceptionResponse', 'assessmentSection', 'isAssessment', 'contentPackVersion', 'appVersion'] as const;

/** Escapes one CSV field. */
function escapeField(value: unknown): string {
  if (value === undefined || value === null) return '';
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Converts events to CSV text. */
export function exportEventsToCsv(events: readonly LearningEvent[]): string {
  const experimentIds = [...new Set(events.flatMap((event) => event.conditions.map((condition) => condition.experiment)))].sort();
  const header = [...BASE_COLUMNS, ...experimentIds.map((id) => `cond:${id}`)];
  const rows = events.map((event) => {
    const base: Record<(typeof BASE_COLUMNS)[number], unknown> = {
      eventId: event.eventId,
      learnerId: event.learnerId,
      sessionId: event.sessionId,
      timestamp: event.timestamp,
      module: event.module,
      kind: event.kind,
      itemId: event.itemId,
      skillNodeIds: event.skillNodeIds.join('|'),
      audioId: event.stimulus?.audioId,
      speakerId: event.stimulus?.speakerId,
      options: event.options?.join('|'),
      response: event.response,
      correctResponse: event.correctResponse,
      correct: event.correct === undefined ? '' : event.correct ? 1 : 0,
      rtMs: event.rtMs,
      hintUsed: event.hintUsed === undefined ? '' : event.hintUsed ? 1 : 0,
      selfRating: event.selfRating,
      cardId: event.cardId,
      perceptionDimension: event.perception?.dimension,
      perceptionLevel: event.perception?.level,
      perceptionContrast: event.perception?.contrast,
      perceptionTarget: event.perception?.target,
      perceptionResponse: event.perception?.response,
      assessmentSection: event.assessmentSection,
      isAssessment: event.isAssessment ? 1 : 0,
      contentPackVersion: event.contentPackVersion,
      appVersion: event.appVersion,
    };
    const conditions = experimentIds.map((id) => event.conditions.find((condition) => condition.experiment === id)?.arm);
    return [...BASE_COLUMNS.map((column) => base[column]), ...conditions].map(escapeField).join(',');
  });
  return [header.join(','), ...rows].join('\n') + '\n';
}
