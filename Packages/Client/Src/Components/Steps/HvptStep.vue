<template>
  <section class="step stack">
    <p class="step__prompt">{{ $t('hvpt.prompt') }}</p>
    <PlayButton :cue="trial.audio" autoplay large hotkey @ended="markAudioEnd" />
    <OptionGrid :options="options" :selected-id="selectedId" :correct-id="trial.targetId" :revealed="isRevealed" :columns="options.length > 3 ? 2 : 1" @select="answerWith" />
    <FeedbackPanel v-if="isRevealed" :is-correct="isCorrect">
      <p v-if="!isCorrect">{{ $t('feedback.contrast') }}</p>
    </FeedbackPanel>
    <StepFooter v-if="isRevealed" @next="$emit('done')" />
  </section>
</template>

<script lang="ts">
// M1 identification trial: hear one word, pick it among minimal-pair options; wrong answers replay correct vs chosen.
import { defineComponent, type PropType } from 'vue';
import type { HvptTrial } from '@learnthai/core';
import FeedbackPanel from '../Common/FeedbackPanel.vue';
import OptionGrid, { type OptionItem } from '../Common/OptionGrid.vue';
import PlayButton from '../Common/PlayButton.vue';
import StepFooter from '../Common/StepFooter.vue';
import { buildCueFor, describeLexeme } from '../../Services/DisplayHelpers.ts';
import { getLearnerStore } from '../../Services/LearnerStore.ts';
import type { SessionRunner } from '../../Services/SessionRunner.ts';

export default defineComponent({
  name: 'HvptStep',
  components: { FeedbackPanel, OptionGrid, PlayButton, StepFooter },
  props: {
    /** Trial to run. */
    trial: { type: Object as PropType<HvptTrial>, required: true },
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
      return this.trial.optionIds.map((id) => {
        const display = describeLexeme(store, id);
        // before the script module, options are IPA; afterwards Thai script (design M1)
        return display.showThai ? { id, primary: display.thai, primaryClass: 'thai', secondary: display.meaning, secondaryClass: 'muted' } : { id, primary: display.ipa, primaryClass: 'ipa', secondary: display.meaning, secondaryClass: 'muted' };
      });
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
      this.isCorrect = id === this.trial.targetId;
      await this.runner.submitAnswer(this.runner.factory.evaluateHvptAnswer(this.trial, id), performance.now() - this.startedAt);
      const store = getLearnerStore();
      if (!this.isCorrect) await store.audio.playSequence([this.trial.audio, buildCueFor(store, id, this.trial.audio.speakerId)]);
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
