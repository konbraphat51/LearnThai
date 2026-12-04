/**
 * Read-only lookup index over a ContentPack (lexemes, sets, clips, speakers, perception nodes).
 * @packageDocumentation
 */
import { buildPerceptionNodeId, buildTonePairContrast } from '../LearnerModel/SkillNodeIds.ts';
import type { AudioClip, ContentPack, ContrastDimension, Lexeme, Letter, MinimalPairSet, PerceptionLevel, Speaker, Text, Tone } from './ContentTypes.ts';

/** Perception node derived from the pack. */
export interface PerceptionNodeDefinition {
  /** Node id. */
  nodeId: string;
  /** Contrast label. */
  contrast: string;
  /** Dimension. */
  dimension: ContrastDimension;
  /** Level. */
  level: PerceptionLevel;
}

/** Fast lookups over a pack. */
export class ContentIndex {
  /** Lexemes by id. */
  readonly lexemeById: ReadonlyMap<string, Lexeme>;
  /** Letters by id. */
  readonly letterById: ReadonlyMap<string, Letter>;
  /** Texts by id. */
  readonly textById: ReadonlyMap<string, Text>;
  /** Speakers by id. */
  readonly speakerById: ReadonlyMap<string, Speaker>;
  /** Training speakers sorted by id. */
  readonly trainSpeakers: readonly Speaker[];
  /** Held-out assessment speakers sorted by id. */
  readonly testSpeakers: readonly Speaker[];
  /** Training perception nodes. */
  readonly perceptionNodes: readonly PerceptionNodeDefinition[];
  private readonly _clipsByTarget: ReadonlyMap<string, AudioClip[]>;

  /** Builds the index. */
  constructor(readonly pack: ContentPack) {
    this.lexemeById = new Map(pack.lexemes.map((lexeme) => [lexeme.id, lexeme]));
    this.letterById = new Map(pack.letters.map((letter) => [letter.id, letter]));
    this.textById = new Map(pack.texts.map((text) => [text.id, text]));
    this.speakerById = new Map(pack.speakers.map((speaker) => [speaker.id, speaker]));
    const sortedSpeakers = [...pack.speakers].sort((a, b) => a.id.localeCompare(b.id));
    this.trainSpeakers = sortedSpeakers.filter((speaker) => speaker.split === 'train');
    this.testSpeakers = sortedSpeakers.filter((speaker) => speaker.split === 'test');
    const clips = new Map<string, AudioClip[]>();
    for (const clip of pack.audioClips) clips.set(clip.targetId, [...(clips.get(clip.targetId) ?? []), clip]);
    this._clipsByTarget = clips;
    this.perceptionNodes = this._derivePerceptionNodes();
  }

  /** Returns a lexeme or throws. */
  getLexeme(id: string): Lexeme {
    const lexeme = this.lexemeById.get(id);
    if (!lexeme) throw new Error(`Unknown lexeme: ${id}`);
    return lexeme;
  }

  /** Category of a lexeme on a dimension at a syllable (tone code, initial, length, final). */
  getCategory(lexemeId: string, dimension: ContrastDimension, syllableIndex: number): string {
    const syllable = this.getLexeme(lexemeId).syllables[syllableIndex];
    if (!syllable) throw new Error(`No syllable ${syllableIndex} in ${lexemeId}`);
    switch (dimension) {
      case 'tone':
        return syllable.tone;
      case 'initial':
        return syllable.initial;
      case 'length':
        return syllable.vowelLength;
      case 'final':
        return syllable.final ?? 'open';
    }
  }

  /** Minimal-pair sets for a use. */
  listSets(use: 'train' | 'assessment'): MinimalPairSet[] {
    return this.pack.minimalPairSets.filter((set) => set.use === use);
  }

  /** Training sets that can produce trials for a node. */
  listSetsForNode(node: PerceptionNodeDefinition): MinimalPairSet[] {
    return this.listSets('train').filter((set) => set.level === node.level && set.dimension === node.dimension && this.listNodeContrasts(set).includes(node.contrast));
  }

  /** Contrast labels a set provides (tone sets provide every tone pair among their items). */
  listNodeContrasts(set: MinimalPairSet): string[] {
    if (set.dimension !== 'tone') return [set.contrast];
    const tones = [...new Set(set.itemIds.map((id) => this.getCategory(id, 'tone', set.syllableIndex)))];
    const contrasts: string[] = [];
    tones.forEach((a, index) => tones.slice(index + 1).forEach((b) => contrasts.push(buildTonePairContrast(a as Tone, b as Tone))));
    return contrasts;
  }

  /** Clips for a target, optionally filtered by split. */
  listClips(targetId: string, split?: 'train' | 'test'): AudioClip[] {
    const clips = this._clipsByTarget.get(targetId) ?? [];
    return split ? clips.filter((clip) => clip.split === split) : clips;
  }

  /** Lexemes identical to the given one except for tones (same thai syllable count and segments). */
  listToneNeighbors(lexemeId: string): Lexeme[] {
    const target = this.getLexeme(lexemeId);
    const segmentKey = (lexeme: Lexeme): string => lexeme.syllables.map((syllable) => `${syllable.initial}|${syllable.vowelLength}|${syllable.ipa.normalize('NFD').replace(/[̀-̌]/g, '')}`).join('.');
    const key = segmentKey(target);
    return this.pack.lexemes.filter((lexeme) => lexeme.id !== lexemeId && segmentKey(lexeme) === key);
  }

  private _derivePerceptionNodes(): PerceptionNodeDefinition[] {
    const nodes = new Map<string, PerceptionNodeDefinition>();
    for (const set of this.listSets('train')) {
      for (const contrast of this.listNodeContrasts(set)) {
        const nodeId = buildPerceptionNodeId(contrast, set.level);
        nodes.set(nodeId, { nodeId, contrast, dimension: set.dimension, level: set.level });
      }
    }
    return [...nodes.values()].sort((a, b) => a.nodeId.localeCompare(b.nodeId));
  }
}
