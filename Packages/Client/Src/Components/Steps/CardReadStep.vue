<template>
  <section class="step stack">
    <p class="step__prompt">{{ $t('read.prompt') }}</p>
    <p class="step__word thai">{{ lexeme.thai }}</p>
    <OptionGrid :options="options" :selected-id="selectedId" :correct-id="task.correctOptionId" :revealed="isRevealed" :columns="2" @select="answerWith" />
    <FeedbackPanel v-if="isRevealed" :is-correct="isCorrect">
      <p>{{ meaning }}</p>
      <PlayButton :cue="task.audio" autoplay hotkey />
    </FeedbackPanel>
    <StepFooter v-if="isRevealed" @next="$emit('done')" />
  </section>
</template>

<script lang="ts">
// Card C (script -> reading): choose the reading among tone variants; audio plays after answering.
import { defineComponent, type PropType } from 'vue';
import type { CardTask, Lexeme } from '@learnthai/core';
import FeedbackPanel from '../Common/FeedbackPanel.vue';
import OptionGrid, { type OptionItem } from '../Common/OptionGrid.vue';
import PlayButton from '../Common/PlayButton.vue';
import StepFooter from '../Common/StepFooter.vue';
import { getLearnerStore } from '../../Services/LearnerStore.ts';
import type { SessionRunner } from '../../Services/SessionRunner.ts';

export default defineComponent({
  name: 'CardReadStep',
  components: { FeedbackPanel, OptionGrid, PlayButton, StepFooter },
  props: {
    /** Card task. */
    task: { type: Object as PropType<CardTask>, required: true },
    /** Session runner. */
    runner: { type: Object as PropType<SessionRunner>, required: true },
  },
  emits: ['done'],
  data() {
    return { selectedId: '', isRevealed: false, isCorrect: false, startedAt: performance.now() };
  },
  computed: {
    lexeme(): Lexeme {
      return getLearnerStore().index.getLexeme(this.task.lexemeId);
    },
    meaning(): string {
      return getLearnerStore().formatMeaning(this.lexeme);
    },
    options(): OptionItem[] {
      return this.task.readingOptions.map((option) => ({ id: option.id, primary: option.ipa, primaryClass: 'ipa' }));
    },
  },
  methods: {
    async answerWith(id: string): Promise<void> {
      if (this.isRevealed) return;
      this.selectedId = id;
      this.isRevealed = true;
      this.isCorrect = id === this.task.correctOptionId;
      await this.runner.submitAnswer(this.runner.factory.evaluateCardAnswer(this.task, id), performance.now() - this.startedAt);
    },
  },
});
</script>

<style scoped>
.step__prompt {
  margin: 0;
  text-align: center;
  font-weight: 600;
}

.step__word {
  margin: 0;
  text-align: center;
  font-size: 3rem;
}
</style>
