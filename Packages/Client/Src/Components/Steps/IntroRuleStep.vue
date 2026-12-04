<template>
  <section class="step stack">
    <p class="step__badge">{{ $t('intro.newRule') }}</p>
    <div class="card">
      <p class="step__rule">{{ $t(`ruleCases.${step.ruleCaseId}`) }}</p>
    </div>
    <div v-for="example in examples" :key="example.lexemeId" class="card stack">
      <div class="step__example">
        <LexemeLabel :lexeme-id="example.lexemeId" force-thai force-ipa />
        <PlayButton :cue="example.cue" />
      </div>
      <ol class="step__derivation">
        <li v-for="line in example.lines" :key="line">{{ line }}</li>
      </ol>
    </div>
    <StepFooter :label="$t('session.continue')" @next="finishIntro" />
  </section>
</template>

<script lang="ts">
// Introduces a tone-rule case with worked examples and their derivations.
import { defineComponent, type PropType } from 'vue';
import type { AudioCue, SessionStep } from '@learnthai/core';
import LexemeLabel from '../Common/LexemeLabel.vue';
import PlayButton from '../Common/PlayButton.vue';
import StepFooter from '../Common/StepFooter.vue';
import { buildCueFor, explainSyllable } from '../../Services/DisplayHelpers.ts';
import { getLearnerStore } from '../../Services/LearnerStore.ts';
import type { SessionRunner } from '../../Services/SessionRunner.ts';

type IntroRule = Extract<SessionStep, { type: 'intro-rule' }>;

export default defineComponent({
  name: 'IntroRuleStep',
  components: { LexemeLabel, PlayButton, StepFooter },
  props: {
    /** Introduction step. */
    step: { type: Object as PropType<IntroRule>, required: true },
    /** Session runner. */
    runner: { type: Object as PropType<SessionRunner>, required: true },
  },
  emits: ['done'],
  computed: {
    examples(): { lexemeId: string; cue: AudioCue; lines: string[] }[] {
      const store = getLearnerStore();
      const speakerId = store.index.trainSpeakers[0]?.id ?? '';
      return this.step.exampleLexemeIds.map((lexemeId) => ({ lexemeId, cue: buildCueFor(store, lexemeId, speakerId), lines: explainSyllable(store, this.$t, lexemeId, store.index.getLexeme(lexemeId).syllables.length - 1) }));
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

.step__rule {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 600;
}

.step__example {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.step__derivation {
  margin: 0;
  padding-left: 1.2rem;
  font-size: 0.9rem;
}
</style>
