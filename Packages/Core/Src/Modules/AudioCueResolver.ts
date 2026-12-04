/**
 * Chooses a speaker and clip for a target, honoring the train/test speaker split.
 * @packageDocumentation
 */
import type { ContentIndex } from '../Content/ContentIndex.ts';
import type { SeededRandom } from '../Math/SeededRandom.ts';
import type { AudioCue } from './TaskTypes.ts';

/** Resolves audio cues. */
export class AudioCueResolver {
  /** Creates a resolver. */
  constructor(private readonly _index: ContentIndex) {}

  /** Picks a cue from up to `talkerCount` speakers of the split, avoiding `avoidSpeakerId` when possible. */
  resolveCue(targetId: string, split: 'train' | 'test', talkerCount: number, random: SeededRandom, avoidSpeakerId: string | null = null): AudioCue {
    const pool = (split === 'train' ? this._index.trainSpeakers : this._index.testSpeakers).slice(0, Math.max(1, talkerCount));
    const clips = this._index.listClips(targetId, split).filter((clip) => pool.some((speaker) => speaker.id === clip.speakerId));
    const text =
      this._index.lexemeById.get(targetId)?.thai ??
      this._index.textById
        .get(targetId)
        ?.tokens.map((token) => token.surface)
        .join('') ??
      targetId;
    if (clips.length > 0) {
      const preferred = clips.filter((clip) => clip.speakerId !== avoidSpeakerId);
      const clip = random.pickOne(preferred.length > 0 ? preferred : clips);
      return { targetId, text, speakerId: clip.speakerId, clipId: clip.id, path: clip.path ?? null };
    }
    if (pool.length === 0) throw new Error(`No ${split} speakers in the content pack`);
    const preferredSpeakers = pool.filter((speaker) => speaker.id !== avoidSpeakerId);
    const speaker = random.pickOne(preferredSpeakers.length > 0 ? preferredSpeakers : pool);
    return { targetId, text, speakerId: speaker.id, clipId: null, path: null };
  }
}
