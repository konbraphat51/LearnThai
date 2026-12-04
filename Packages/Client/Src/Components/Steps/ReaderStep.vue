<template>
  <section class="step stack">
    <h2 class="step__title thai">{{ text.title }}</h2>
    <div v-if="!isAssessment" class="step__toolbar">
      <span class="muted">{{ $t('reader.boundaries') }}</span>
      <div class="step__modes" role="radiogroup" :aria-label="$t('reader.boundaries')">
        <button v-for="mode in modes" :key="mode" type="button" role="radio" class="step__mode" :class="{ 'step__mode--active': boundaryMode === mode }" :aria-checked="boundaryMode === mode" @click="boundaryMode = mode">{{ $t(`reader.modes.${mode}`) }}</button>
      </div>
    </div>
    <p class="step__text thai" :class="`step__text--${boundaryMode}`">
      <template v-for="(token, index) in text.tokens" :key="index">
        <button v-if="token.isContent && !isAssessment" type="button" class="step__token" :class="{ 'step__token--active': selectedIndex === index }" @click="lookUp(index)">{{ token.surface }}</button>
        <span v-else class="step__plain">{{ token.surface }}</span>
      </template>
    </p>
    <PlayButton v-if="!isAssessment" :cue="textCue" :label="$t('reader.playAll')" />
    <div v-if="lookup" class="card step__lookup" role="dialog" aria-live="polite">
      <template v-if="lookup.lexemeId">
        <LexemeLabel :lexeme-id="lookup.lexemeId" force-thai force-ipa />
        <div class="step__lookup-actions">
          <PlayButton :cue="lookup.cue" autoplay />
          <button v-if="lookup.canAdd" type="button" class="button" :disabled="lookup.isAdded" @click="addToReview">{{ $t(lookup.isAdded ? 'reader.added' : 'reader.addToReview') }}</button>
        </div>
      </template>
      <p v-else class="muted">{{ $t('reader.unknownWord') }}</p>
    </div>
    <div v-if="text.questions.length > 0" class="stack">
      <h3 class="step__subtitle">{{ $t('reader.questions') }}</h3>
      <div v-for="question in text.questions" :key="question.id" class="stack">
        <p class="step__question">{{ isJapanese ? question.promptJa : question.promptEn }}</p>
        <OptionGrid :options="choicesOf(question)" :selected-id="answers[question.id] ?? ''" :correct-id="String(question.answerIndex)" :revealed="question.id in answers" @select="(id: string) => answerQuestion(question, id)" />
      </div>
    </div>
    <StepFooter :label="$t('reader.finish')" :disabled="!allAnswered" @next="finishReading" />
  </section>
</template>

<script lang="ts">
// M4 graded reader: word-gap modes, tap-to-look-up with audio, add-to-review, comprehension questions (no translation).
import { defineComponent, type PropType } from 'vue';
import { NewItemSelector, type AudioCue, type ComprehensionQuestion, type SessionStep, type Text } from '@learnthai/core';
import LexemeLabel from '../Common/LexemeLabel.vue';
import OptionGrid, { type OptionItem } from '../Common/OptionGrid.vue';
import PlayButton from '../Common/PlayButton.vue';
import StepFooter from '../Common/StepFooter.vue';
import { buildCueFor } from '../../Services/DisplayHelpers.ts';
import { getLearnerStore } from '../../Services/LearnerStore.ts';
import type { SessionRunner } from '../../Services/SessionRunner.ts';

type ReaderStepData = Extract<SessionStep, { type: 'reader' }>;
type BoundaryMode = ReaderStepData['boundaryMode'];

export default defineComponent({
  name: 'ReaderStep',
  components: { LexemeLabel, OptionGrid, PlayButton, StepFooter },
  props: {
    /** Reader step. */
    step: { type: Object as PropType<ReaderStepData>, required: true },
    /** Session runner. */
    runner: { type: Object as PropType<SessionRunner>, required: true },
  },
  emits: ['done'],
  data() {
    return {
      boundaryMode: this.step.boundaryMode as BoundaryMode,
      modes: ['none', 'thin', 'space'] as BoundaryMode[],
      selectedIndex: -1,
      lookup: null as null | { lexemeId: string | null; cue: AudioCue; canAdd: boolean; isAdded: boolean },
      answers: {} as Record<string, string>,
      startedAt: performance.now(),
    };
  },
  computed: {
    text(): Text {
      const text = getLearnerStore().index.textById.get(this.step.textId);
      if (!text) throw new Error(`Unknown text ${this.step.textId}`);
      return text;
    },
    isAssessment(): boolean {
      return this.runner.isAssessment;
    },
    isJapanese(): boolean {
      return getLearnerStore().ui.settings.meaningLanguage === 'ja';
    },
    textCue(): AudioCue {
      const store = getLearnerStore();
      const clip = store.index.listClips(this.text.id)[0];
      return { targetId: this.text.id, text: this.text.tokens.map((token) => token.surface).join(''), speakerId: clip?.speakerId ?? store.index.trainSpeakers[0]?.id ?? '', clipId: clip?.id ?? null, path: clip?.path ?? null };
    },
    allAnswered(): boolean {
      return this.text.questions.every((question) => question.id in this.answers);
    },
  },
  methods: {
    choicesOf(question: ComprehensionQuestion): OptionItem[] {
      return question.choices.map((choice, index) => ({ id: String(index), primary: this.isJapanese ? choice.ja : choice.en }));
    },
    async lookUp(index: number): Promise<void> {
      const store = getLearnerStore();
      const token = this.text.tokens[index];
      if (!token) return;
      this.selectedIndex = index;
      const lexemeId = token.lexemeId ?? null;
      const speakerId = store.index.trainSpeakers[0]?.id ?? '';
      const lexeme = lexemeId ? store.index.lexemeById.get(lexemeId) : undefined;
      this.lookup = {
        lexemeId,
        cue: lexemeId ? buildCueFor(store, lexemeId, speakerId) : { targetId: token.surface, text: token.surface, speakerId, clipId: null, path: null },
        canAdd: !!lexeme && lexeme.isVocabulary && !(lexeme.id in store.createView().state.introducedLexemes),
        isAdded: false,
      };
      if (lexemeId) await this.runner.submitReaderLookup(this.text.id, lexemeId);
    },
    async addToReview(): Promise<void> {
      const store = getLearnerStore();
      if (!this.lookup?.lexemeId) return;
      const lexeme = store.index.getLexeme(this.lookup.lexemeId);
      const cardDirections = new NewItemSelector(store.createView()).listCardDirections(lexeme);
      await this.runner.submitIntroduction({ type: 'intro-lexeme', lexemeId: lexeme.id, cardDirections, audio: this.lookup.cue, conditions: [] });
      this.lookup.isAdded = true;
    },
    async answerQuestion(question: ComprehensionQuestion, id: string): Promise<void> {
      if (question.id in this.answers) return;
      this.answers = { ...this.answers, [question.id]: id };
      const correctId = String(question.answerIndex);
      await this.runner.submitAnswer({ module: 'reader', kind: 'answer', itemId: `${this.text.id}:${question.id}`, skillNodeIds: [], conditions: this.step.conditions, options: question.choices.map((_, index) => String(index)), response: id, correctResponse: correctId, correct: id === correctId }, performance.now() - this.startedAt);
    },
    async finishReading(): Promise<void> {
      const wordsRead = this.text.tokens.filter((token) => token.isContent).length;
      await this.runner.submitReaderFinish(this.text.id, wordsRead, performance.now() - this.startedAt);
      this.$emit('done');
    },
  },
});
</script>

<style scoped>
.step__title {
  margin: 0;
  text-align: center;
  font-size: 1.5rem;
}

.step__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.85rem;
}

.step__modes {
  display: inline-flex;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  overflow: hidden;
}

.step__mode {
  min-height: 40px;
  padding: 6px 12px;
  border: none;
  background: var(--color-surface);
}

.step__mode--active {
  background: var(--color-primary);
  color: var(--color-primary-text);
}

.step__text {
  margin: 0;
  font-size: 1.6rem;
  line-height: 2.2;
  word-break: keep-all;
  overflow-wrap: anywhere;
}

.step__token {
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  line-height: inherit;
  border-radius: 6px;
}

.step__text--thin .step__token {
  border-right: 1px solid var(--color-border);
  padding: 0 2px;
}

.step__text--space .step__token {
  margin-right: 0.4em;
}

.step__token--active {
  background: var(--color-warning-bg);
}

.step__lookup {
  position: sticky;
  bottom: calc(80px + var(--safe-bottom));
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-shadow: 0 6px 24px rgb(0 0 0 / 0.15);
}

.step__lookup-actions {
  display: flex;
  justify-content: center;
  gap: 12px;
}

.step__subtitle {
  margin: 8px 0 0;
  font-size: 1rem;
}

.step__question {
  margin: 0;
  font-weight: 600;
}
</style>
