/**
 * Presentation helpers shared by step components: how to show a word, build matching audio cues, and phrase rule derivations.
 */
import { deriveStoredSyllable, joinIpa, type AudioCue, type Lexeme, type ToneDerivationStep } from '@learnthai/core';
import type { LearnerStore } from './LearnerStore.ts';

/** How one word should be displayed right now. */
export interface LexemeDisplay {
  /** Lexeme id. */
  id: string;
  /** Thai script. */
  thai: string;
  /** IPA joined by spaces. */
  ipa: string;
  /** Meaning in the chosen language. */
  meaning: string;
  /** Show Thai script (script module open). */
  showThai: boolean;
  /** Show IPA (not yet faded for this word). */
  showIpa: boolean;
}

/** Describes a lexeme for display, applying script unlock and per-word phonetic fading. */
export function describeLexeme(store: LearnerStore, lexemeId: string): LexemeDisplay {
  const lexeme: Lexeme = store.index.getLexeme(lexemeId);
  const view = store.createView();
  const showThai = view.checkScriptUnlocked();
  return {
    id: lexeme.id,
    thai: lexeme.thai,
    ipa: joinIpa(lexeme.syllables.map((syllable) => syllable.ipa)),
    meaning: store.formatMeaning(lexeme),
    showThai,
    showIpa: !showThai || !view.checkPhoneticHidden(lexeme, store.readClock().day),
  };
}

/** Audio cue for a lexeme spoken by a given speaker (clip when available, otherwise synthesis). */
export function buildCueFor(store: LearnerStore, lexemeId: string, speakerId: string): AudioCue {
  const clip = store.index.listClips(lexemeId).find((candidate) => candidate.speakerId === speakerId);
  return { targetId: lexemeId, text: store.index.getLexeme(lexemeId).thai, speakerId, clipId: clip?.id ?? null, path: clip?.path ?? null };
}

/** Translator function signature used by helpers. */
export type Translate = (key: string, params?: Record<string, unknown>) => string;

/** Localizes one derivation step. */
export function formatDerivationStep(t: Translate, step: ToneDerivationStep): string {
  const params: Record<string, string> = { ...step.params };
  if (params.cls) params.cls = t(`classes.${params.cls}`);
  if (params.tone) params.tone = t(`tones.${params.tone}`);
  if (params.length) params.length = t(`vowelLength.${params.length}`);
  if (params.mark) params.mark = t(`marks.${params.mark}`);
  return t(`ruleStep.${step.key.replace('rule.step.', '')}`, params);
}

/** Localized derivation lines for one syllable of a lexeme. */
export function explainSyllable(store: LearnerStore, t: Translate, lexemeId: string, syllableIndex: number): string[] {
  const syllable = store.index.getLexeme(lexemeId).syllables[syllableIndex];
  if (!syllable) return [];
  return deriveStoredSyllable(syllable).steps.map((step) => formatDerivationStep(t, step));
}

/** CSS class for a consonant class color. */
export function classColorOf(consonantClass: string): string {
  return `class-${consonantClass}`;
}
