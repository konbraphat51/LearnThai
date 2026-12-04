<template>
  <section class="step stack">
    <p class="step__prompt">{{ $t('listen.prompt') }}</p>
    <PlayButton :cue="task.audio" autoplay large hotkey @ended="markAudioEnd" />
    <OptionGrid :options="options" :selected-id="selectedId" :correct-id="task.correctOptionId" :revealed="isRevealed" :columns="2" @select="answerWith" />
    <FeedbackPanel v-if="isRevealed" :is-correct="isCorrect">
      <LexemeLabel :lexeme-id="task.lexemeId" force-ipa />
    </FeedbackPanel>
    <StepFooter v-if="isRevealed" @next="$emit('done')" />
  </section>
</template>

<script lang="ts">
// Card A (sound -> meaning): meaning options include words differing only in tone.
import { defineComponent, type PropType } from 'vue';
import type { CardTask } from '@learnthai/core';
import FeedbackPanel from '../Common/FeedbackPanel.vue';
import LexemeLabel from '../Common/LexemeLabel.vue';
import OptionGrid, { type OptionItem } from '../Common/OptionGrid.vue';
import PlayButton from '../Common/PlayButton.vue';
import StepFooter from '../Common/StepFooter.vue';
import { buildCueFor } from '../../Services/DisplayHelpers.ts';
import { getLearnerStore } from '../../Services/LearnerStore.ts';
import type { SessionRunner } from '../../Services/SessionRunner.ts';

export default defineComponent({
  name: 'CardListenStep',
  components: { FeedbackPanel, LexemeLabel, OptionGrid, PlayButton, StepFooter },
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
    options(): OptionItem[] {
      const store = getLearnerStore();
      return this.task.optionIds.map((id) => ({ id, primary: store.formatMeaning(store.index.getLexeme(id)) }));
    },
  },
  methods: {
    markAudioEnd(at: number): void {
      this.startedAt = at;
    },
    async answerWith(id: string): Promise<void> {
      if (this.isRevealed) return;
      this.selectedId = id;
      this.isRevealed = true;
      this.isCorrect = id === this.task.correctOptionId;
      await this.runner.submitAnswer(this.runner.factory.evaluateCardAnswer(this.task, id), performance.now() - this.startedAt);
      const store = getLearnerStore();
      if (!this.isCorrect && store.index.listToneNeighbors(this.task.lexemeId).some((lexeme) => lexeme.id === id)) await store.audio.playSequence([this.task.audio, buildCueFor(store, id, this.task.audio.speakerId)]);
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
</style>
