<template>
  <section class="step stack">
    <p class="step__badge">{{ $t('intro.newWord') }}</p>
    <div class="card stack">
      <LexemeLabel :lexeme-id="step.lexemeId" force-ipa large />
      <p v-if="lexeme.classifier" class="step__note muted">{{ $t('intro.classifier', { c: lexeme.classifier }) }}</p>
      <div class="step__talkers">
        <PlayButton :cue="step.audio" hotkey :label="$t('intro.voice', { n: 1 })" autoplay />
        <PlayButton v-if="secondCue" :cue="secondCue" :label="$t('intro.voice', { n: 2 })" />
      </div>
    </div>
    <StepFooter :label="$t('session.continue')" @next="finishIntro" />
  </section>
</template>

<script lang="ts">
// Introduces a word with IPA, meaning and two talkers, then creates its cards.
import { defineComponent, type PropType } from 'vue';
import type { AudioCue, Lexeme, SessionStep } from '@learnthai/core';
import LexemeLabel from '../Common/LexemeLabel.vue';
import PlayButton from '../Common/PlayButton.vue';
import StepFooter from '../Common/StepFooter.vue';
import { buildCueFor } from '../../Services/DisplayHelpers.ts';
import { getLearnerStore } from '../../Services/LearnerStore.ts';
import type { SessionRunner } from '../../Services/SessionRunner.ts';

type IntroLexeme = Extract<SessionStep, { type: 'intro-lexeme' }>;

export default defineComponent({
  name: 'IntroLexemeStep',
  components: { LexemeLabel, PlayButton, StepFooter },
  props: {
    /** Introduction step. */
    step: { type: Object as PropType<IntroLexeme>, required: true },
    /** Session runner. */
    runner: { type: Object as PropType<SessionRunner>, required: true },
  },
  emits: ['done'],
  computed: {
    lexeme(): Lexeme {
      return getLearnerStore().index.getLexeme(this.step.lexemeId);
    },
    secondCue(): AudioCue | null {
      const store = getLearnerStore();
      const other = store.index.trainSpeakers.find((speaker) => speaker.id !== this.step.audio.speakerId);
      return other ? buildCueFor(store, this.step.lexemeId, other.id) : null;
    },
  },
  methods: {
    async finishIntro(): Promise<void> {
      await this.runner.submitIntroduction(this.step);
      this.$emit('done');
    },
  },
});
</script>

<style scoped>
.step__badge {
  margin: 0;
  text-align: center;
  font-weight: 700;
  color: var(--color-primary);
}

.step__note {
  margin: 0;
  text-align: center;
}

.step__talkers {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  gap: 16px;
}

.step__talkers > * {
  flex: 1 1 0;
  max-width: 160px;
}
</style>
