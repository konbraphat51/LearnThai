<template>
  <section class="step stack">
    <p class="step__prompt">{{ $t('rule.prompt') }}</p>
    <p class="step__word thai">
      <span v-for="(syllable, index) in lexeme.syllables" :key="index" :class="[index === exercise.syllableIndex ? 'step__target' : 'step__other', index === exercise.syllableIndex && isRevealed ? classColor : '']">{{ syllable.thai }}</span>
    </p>
    <p v-if="lexeme.syllables.length > 1" class="step__hint muted">{{ $t('rule.syllable', { n: exercise.syllableIndex + 1 }) }}</p>
    <OptionGrid :options="options" :selected-id="selectedId" :correct-id="exercise.correctTone" :revealed="isRevealed" :columns="2" @select="answerWith" />
    <FeedbackPanel v-if="isRevealed" :is-correct="isCorrect">
      <p class="ipa">{{ ipa }} · {{ meaning }}</p>
      <ol class="step__derivation">
        <li v-for="line in derivation" :key="line">{{ line }}</li>
      </ol>
      <PlayButton :cue="exercise.audio" autoplay hotkey />
    </FeedbackPanel>
    <StepFooter v-if="isRevealed" @next="$emit('done')" />
  </section>
</template>

<script lang="ts">
// M3 rule exercise: name the tone from spelling; feedback shows the derivation (class -> live/dead -> mark -> tone).
import { defineComponent, type PropType } from 'vue';
import { TONES_ALL, joinIpa, type Lexeme, type RuleExercise } from '@learnthai/core';
import FeedbackPanel from '../Common/FeedbackPanel.vue';
import OptionGrid, { type OptionItem } from '../Common/OptionGrid.vue';
import PlayButton from '../Common/PlayButton.vue';
import StepFooter from '../Common/StepFooter.vue';
import { classColorOf, explainSyllable } from '../../Services/DisplayHelpers.ts';
import { getLearnerStore } from '../../Services/LearnerStore.ts';
import type { SessionRunner } from '../../Services/SessionRunner.ts';

export default defineComponent({
  name: 'RuleStep',
  components: { FeedbackPanel, OptionGrid, PlayButton, StepFooter },
  props: {
    /** Exercise to run. */
    exercise: { type: Object as PropType<RuleExercise>, required: true },
    /** Session runner. */
    runner: { type: Object as PropType<SessionRunner>, required: true },
  },
  emits: ['done'],
  data() {
    return { selectedId: '', isRevealed: false, isCorrect: false, startedAt: performance.now() };
  },
  computed: {
    lexeme(): Lexeme {
      return getLearnerStore().index.getLexeme(this.exercise.lexemeId);
    },
    ipa(): string {
      return joinIpa(this.lexeme.syllables.map((syllable) => syllable.ipa));
    },
    meaning(): string {
      return getLearnerStore().formatMeaning(this.lexeme);
    },
    classColor(): string {
      return classColorOf(this.lexeme.syllables[this.exercise.syllableIndex]?.initialClass ?? 'mid');
    },
    options(): OptionItem[] {
      return TONES_ALL.map((tone) => ({ id: tone, primary: this.$t(`tones.${tone}`) }));
    },
    derivation(): string[] {
      return explainSyllable(getLearnerStore(), this.$t, this.exercise.lexemeId, this.exercise.syllableIndex);
    },
  },
  methods: {
    async answerWith(tone: string): Promise<void> {
      if (this.isRevealed) return;
      this.selectedId = tone;
      this.isRevealed = true;
      this.isCorrect = tone === this.exercise.correctTone;
      await this.runner.submitAnswer(this.runner.factory.evaluateRuleAnswer(this.exercise, tone), performance.now() - this.startedAt);
    },
  },
});
</script>

<style scoped>
.step__prompt,
.step__hint {
  margin: 0;
  text-align: center;
  font-weight: 600;
}

.step__word {
  margin: 0;
  text-align: center;
  font-size: 3rem;
}

.step__other {
  opacity: 0.45;
}

.step__target {
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 10px;
}

.step__derivation {
  margin: 0;
  padding-left: 1.2rem;
  font-size: 0.9rem;
  color: var(--color-text);
}
</style>
