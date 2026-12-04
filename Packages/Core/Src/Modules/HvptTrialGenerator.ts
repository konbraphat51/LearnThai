/**
 * Builds adaptive HVPT blocks (M1): weak nodes weighted up, ~20% mastered nodes mixed in, talkers and contrasts interleaved.
 * @packageDocumentation
 */
import type { PerceptionNodeDefinition } from '../Content/ContentIndex.ts';
import type { LearnerStateView } from '../LearnerModel/LearnerStateView.ts';
import { parsePerceptionNodeId } from '../LearnerModel/SkillNodeIds.ts';
import { EXPERIMENT_IDS } from '../Experiments/ExperimentAssigner.ts';
import type { SeededRandom } from '../Math/SeededRandom.ts';
import { AudioCueResolver } from './AudioCueResolver.ts';
import type { HvptTrial } from './TaskTypes.ts';

/** Generates HVPT trials. */
export class HvptTrialGenerator {
  private readonly _audio: AudioCueResolver;

  /** Creates a generator over a learner view. */
  constructor(private readonly _view: LearnerStateView) {
    this._audio = new AudioCueResolver(_view.index);
  }

  /** Builds a block of trials; `focusNodeIds` get extra weight (diagnosis follow-up). */
  buildBlock(count: number, day: number, random: SeededRandom, focusNodeIds: ReadonlySet<string> = new Set()): HvptTrial[] {
    const nodes = this._view.listActivePerceptionNodes(day).filter((node) => this._view.index.listSetsForNode(node).length > 0);
    if (nodes.length === 0) return [];
    const mastered = nodes.filter((node) => this._view.checkNodeMastered(node.nodeId, day));
    const unmastered = nodes.filter((node) => !mastered.includes(node));
    const trials: HvptTrial[] = [];
    let previous: HvptTrial | null = null;
    for (let index = 0; index < count; index++) {
      const useMastered = mastered.length > 0 && (unmastered.length === 0 || random.nextFloat() < this._view.config.perception.masteredMixRatio);
      const pool = (useMastered ? mastered : unmastered).filter((node) => nodes.length === 1 || node.nodeId !== previous?.nodeId);
      const node = random.pickWeighted(pool.length > 0 ? pool : nodes, (candidate) => this._weighNode(candidate, day, focusNodeIds));
      const trial = this.buildTrial(node, random, previous, `hvpt-${index}`);
      trials.push(trial);
      previous = trial;
    }
    return trials;
  }

  /** Builds one trial for a node. */
  buildTrial(node: PerceptionNodeDefinition, random: SeededRandom, previous: HvptTrial | null, taskId: string): HvptTrial {
    const index = this._view.index;
    const set = random.pickOne(index.listSetsForNode(node));
    const categoryById: Record<string, string> = {};
    for (const id of set.itemIds) categoryById[id] = index.getCategory(id, set.dimension, set.syllableIndex);
    // tone nodes target one of the pair's tones; other nodes target any item
    const pairTones = node.dimension === 'tone' ? parsePerceptionNodeId(node.nodeId).contrast.replace('tone:', '').split('-') : null;
    let candidates = set.itemIds.filter((id) => !pairTones || pairTones.includes(categoryById[id] as string));
    if (candidates.length > 1 && previous) candidates = candidates.filter((id) => id !== previous.targetId);
    const targetId = random.pickOne(candidates);
    const talkerCount = this._view.computeTalkerCount(node);
    return {
      taskId,
      nodeId: node.nodeId,
      setId: set.id,
      dimension: set.dimension,
      level: set.level,
      contrast: set.dimension === 'tone' ? null : set.contrast,
      targetId,
      optionIds: random.shuffle(set.itemIds),
      categoryById,
      audio: this._audio.resolveCue(targetId, 'train', talkerCount, random, previous?.audio.speakerId ?? null),
      conditions: this._view.assigner.buildConditions(EXPERIMENT_IDS.talkerCount, node.contrast),
    };
  }

  private _weighNode(node: PerceptionNodeDefinition, day: number, focusNodeIds: ReadonlySet<string>): number {
    const weakness = 1 - this._view.summarizePerceptionNode(node.nodeId, day).mean;
    return weakness + 0.1 + (focusNodeIds.has(node.nodeId) ? 1 : 0);
  }
}
