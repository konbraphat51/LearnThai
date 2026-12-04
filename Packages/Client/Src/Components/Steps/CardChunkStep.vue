<template>
  <section class="step stack">
    <p class="step__prompt">{{ $t('chunk.prompt') }}</p>
    <template v-if="chunk">
      <p class="step__sentence thai">{{ chunk.sentence }}</p>
      <p class="step__translation muted">{{ translation }}</p>
      <OptionGrid :options="options" :selected-id="selectedId" :correct-id="String(chunk.answerIndex)" :revealed="isRevealed" :columns="3" @select="answerWith" />
      <FeedbackPanel v-if="isRevealed" :is-correct="isCorrect">
        <p class="thai">{{ completed }}</p>
      </FeedbackPanel>
    </template>
    <StepFooter v-if="isRevealed || !chunk" @next="$emit('done')" />
  </section>
</template>

<script lang="ts">
// Card D (chunk): pick the classifier/particle that fills the gap.
import { defineComponent, type PropType } from 'vue';
import type { CardTask, ChunkItem } from '@learnthai/core';
import FeedbackPanel from '../Common/FeedbackPanel.vue';
import OptionGrid, { type OptionItem } from '../Common/OptionGrid.vue';
import StepFooter from '../Common/StepFooter.vue';
import { getLearnerStore } from '../../Services/LearnerStore.ts';
import type { SessionRunner } from '../../Services/SessionRunner.ts';

export default defineComponent({
  name: 'CardChunkStep',
  components: { FeedbackPanel, OptionGrid, StepFooter },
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
    chunk(): ChunkItem | undefined {
      return getLearnerStore().index.pack.chunkItems.find((item) => item.id === this.task.chunkItemId);
    },
    translation(): string {
      if (!this.chunk) return '';
      return getLearnerStore().ui.settings.meaningLanguage === 'ja' ? this.chunk.translationJa : this.chunk.translationEn;
    },
    options(): OptionItem[] {
      return (this.chunk?.choices ?? []).map((choice, index) => ({ id: String(index), primary: choice, primaryClass: 'thai' }));
    },
    completed(): string {
      return this.chunk ? this.chunk.sentence.replace('＿', this.chunk.choices[this.chunk.answerIndex] ?? '') : '';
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

.step__sentence {
  margin: 0;
  text-align: center;
  font-size: 2rem;
}

.step__translation {
  margin: 0;
  text-align: center;
}
</style>
