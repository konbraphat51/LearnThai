/**
 * Builders and parsers for skill-node and card ids shared by the learner model, scheduler and event log.
 * @packageDocumentation
 */
import { TONES_ALL, type PerceptionLevel, type Tone } from '../Content/ContentTypes.ts';

/** Vocabulary card directions (design M2: A listen, B speak, C read, D chunk). */
export type CardDirection = 'listen' | 'speak' | 'read' | 'chunk';

/** All card directions. */
export const CARD_DIRECTIONS_ALL: readonly CardDirection[] = ['listen', 'speak', 'read', 'chunk'];

/** Canonical contrast label for a tone pair, e.g. 'tone:M-L'. */
export function buildTonePairContrast(a: Tone, b: Tone): string {
  const [first, second] = [a, b].sort((x, y) => TONES_ALL.indexOf(x) - TONES_ALL.indexOf(y));
  return `tone:${first}-${second}`;
}

/** All 10 tone-pair contrasts. */
export function listTonePairContrasts(): string[] {
  const contrasts: string[] = [];
  TONES_ALL.forEach((a, index) => TONES_ALL.slice(index + 1).forEach((b) => contrasts.push(buildTonePairContrast(a, b))));
  return contrasts;
}

/** Perception node id, e.g. 'perc:tone:M-L:syllable'. */
export function buildPerceptionNodeId(contrast: string, level: PerceptionLevel): string {
  return `perc:${contrast}:${level}`;
}

/** Splits a perception node id into contrast and level. */
export function parsePerceptionNodeId(nodeId: string): { contrast: string; level: PerceptionLevel } {
  const parts = nodeId.split(':');
  return { contrast: parts.slice(1, -1).join(':'), level: parts[parts.length - 1] as PerceptionLevel };
}

/** Vocabulary card id, e.g. 'lex-maa-R#listen'. */
export function buildCardId(lexemeId: string, direction: CardDirection): string {
  return `${lexemeId}#${direction}`;
}

/** Splits a card id. */
export function parseCardId(cardId: string): { lexemeId: string; direction: CardDirection } {
  const index = cardId.lastIndexOf('#');
  return { lexemeId: cardId.slice(0, index), direction: cardId.slice(index + 1) as CardDirection };
}

/** Grammar node id, e.g. 'gram:classifier:comprehension'. */
export function buildGrammarNodeId(grammarId: string, stage: 'comprehension' | 'guided' | 'spontaneous'): string {
  return `gram:${grammarId}:${stage}`;
}
