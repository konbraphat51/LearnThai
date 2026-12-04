<template>
  <section class="step stack">
    <p class="step__badge">{{ $t('intro.newLetter') }}</p>
    <div class="card stack step__center">
      <p class="step__letter thai" :class="classColor">{{ letter.char }}</p>
      <p class="step__name thai">{{ letter.name }}</p>
      <p>
        <strong :class="classColor">{{ $t('intro.class') }}: {{ $t(`classes.${letter.consonantClass}`) }}</strong>
      </p>
      <p class="ipa">{{ $t('intro.initialSound', { s: letter.initial }) }}</p>
      <p class="ipa">{{ letter.final ? $t('intro.finalSound', { s: letter.final }) : $t('intro.noFinal') }}</p>
    </div>
    <div v-if="examples.length > 0" class="stack">
      <p class="muted">{{ $t('intro.examples') }}</p>
      <div v-for="example in examples" :key="example.lexemeId" class="card step__example">
        <LexemeLabel :lexeme-id="example.lexemeId" force-thai force-ipa />
        <PlayButton :cue="example.cue" />
      </div>
    </div>
    <StepFooter :label="$t('session.continue')" @next="finishIntro" />
  </section>
</template>

<script lang="ts">
// Introduces a consonant letter: class (color-coded), initial and final sounds, example words.
import { defineComponent, type PropType } from 'vue';
import type { AudioCue, Letter, SessionStep } from '@learnthai/core';
import LexemeLabel from '../Common/LexemeLabel.vue';
import PlayButton from '../Common/PlayButton.vue';
import StepFooter from '../Common/StepFooter.vue';
import { buildCueFor, classColorOf } from '../../Services/DisplayHelpers.ts';
import { getLearnerStore } from '../../Services/LearnerStore.ts';
import type { SessionRunner } from '../../Services/SessionRunner.ts';

type IntroLetter = Extract<SessionStep, { type: 'intro-letter' }>;

export default defineComponent({
  name: 'IntroLetterStep',
  components: { LexemeLabel, PlayButton, StepFooter },
  props: {
    /** Introduction step. */
    step: { type: Object as PropType<IntroLetter>, required: true },
    /** Session runner. */
    runner: { type: Object as PropType<SessionRunner>, required: true },
  },
  emits: ['done'],
  computed: {
    letter(): Letter {
      const letter = getLearnerStore().index.letterById.get(this.step.letterId);
      if (!letter) throw new Error(`Unknown letter ${this.step.letterId}`);
      return letter;
    },
    classColor(): string {
      return classColorOf(this.letter.consonantClass);
    },
    examples(): { lexemeId: string; cue: AudioCue }[] {
      const store = getLearnerStore();
      const speakerId = store.index.trainSpeakers[0]?.id ?? '';
      return store.index.pack.lexemes
        .filter((lexeme) => lexeme.isVocabulary && lexeme.syllables[0]?.initialLetter === this.letter.char)
        .sort((a, b) => a.freqRank - b.freqRank)
        .slice(0, 2)
        .map((lexeme) => ({ lexemeId: lexeme.id, cue: buildCueFor(store, lexeme.id, speakerId) }));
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

.step__center {
  align-items: center;
  text-align: center;
}

.step__center p {
  margin: 0;
}

.step__letter {
  font-size: 5rem;
  line-height: 1.3;
}

.step__name {
  font-size: 1.3rem;
}

.step__example {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
</style>
