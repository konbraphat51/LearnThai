<template>
  <section class="step stack">
    <p class="step__prompt">{{ $t('speak.prompt') }}</p>
    <p class="step__meaning">{{ meaning }}</p>
    <p v-if="!canRecord" class="notice">{{ $t('speak.noMic') }}</p>
    <div v-else class="step__recorder">
      <button type="button" class="button" :class="{ 'button--primary': !isRecording }" @click="toggleRecording">{{ $t(isRecording ? 'speak.stop' : 'speak.record') }}</button>
      <button v-if="recording" type="button" class="button" @click="playMine">{{ $t('speak.playMine') }}</button>
    </div>
    <button v-if="!isRevealed" type="button" class="button button--block" @click="reveal">{{ $t('speak.reveal') }}</button>
    <div v-else class="card stack">
      <LexemeLabel :lexeme-id="task.lexemeId" force-ipa :show-meaning="false" large />
      <PlayButton :cue="task.audio" autoplay hotkey :label="$t('speak.playModel')" />
      <p class="step__prompt">{{ $t('speak.rate') }}</p>
      <div class="step__ratings">
        <button v-for="rating in ratings" :key="rating" type="button" class="button" @click="rateWith(rating)">
          <kbd class="step__key" aria-hidden="true">{{ rating }}</kbd
          >{{ $t(`speak.ratings.${rating}`) }}
        </button>
      </div>
    </div>
  </section>
</template>

<script lang="ts">
// Card B (meaning -> speech): record, compare with the model, then self-rate (logged separately from automatic scores).
import { defineComponent, markRaw, type PropType } from 'vue';
import type { CardTask } from '@learnthai/core';
import LexemeLabel from '../Common/LexemeLabel.vue';
import PlayButton from '../Common/PlayButton.vue';
import { AudioRecorder, checkRecordingSupported } from '../../Services/AudioRecorder.ts';
import { getLearnerStore } from '../../Services/LearnerStore.ts';
import { listenShortcut, readDigitIndex } from '../../Services/KeyboardShortcuts.ts';
import type { SessionRunner } from '../../Services/SessionRunner.ts';

export default defineComponent({
  name: 'CardSpeakStep',
  components: { LexemeLabel, PlayButton },
  props: {
    /** Card task. */
    task: { type: Object as PropType<CardTask>, required: true },
    /** Session runner. */
    runner: { type: Object as PropType<SessionRunner>, required: true },
  },
  emits: ['done'],
  data() {
    return { isRevealed: false, isRecording: false, recording: null as Blob | null, recorder: markRaw(new AudioRecorder()), canRecord: checkRecordingSupported(), startedAt: performance.now(), ratings: [1, 2, 3, 4] as const, isSubmitting: false, removeShortcut: null as (() => void) | null };
  },
  computed: {
    meaning(): string {
      const store = getLearnerStore();
      return store.formatMeaning(store.index.getLexeme(this.task.lexemeId));
    },
  },
  mounted() {
    // Enter reveals the answer; 1-4 rate it once revealed
    this.removeShortcut = listenShortcut((event) => {
      if (!this.isRevealed) return event.key === 'Enter' ? (this.reveal(), true) : false;
      const index = readDigitIndex(event);
      const rating = index === null ? undefined : this.ratings[index];
      if (!rating) return false;
      void this.rateWith(rating);
      return true;
    });
  },
  beforeUnmount() {
    this.removeShortcut?.();
  },
  methods: {
    async toggleRecording(): Promise<void> {
      try {
        if (this.isRecording) {
          this.recording = markRaw(await this.recorder.stopRecording());
          this.isRecording = false;
        } else {
          await this.recorder.startRecording();
          this.isRecording = true;
        }
      } catch {
        this.isRecording = false;
        this.canRecord = false;
      }
    },
    async playMine(): Promise<void> {
      if (this.recording) await getLearnerStore().audio.playBlob(this.recording);
    },
    reveal(): void {
      this.isRevealed = true;
    },
    async rateWith(rating: 1 | 2 | 3 | 4): Promise<void> {
      if (this.isSubmitting) return;
      this.isSubmitting = true;
      await this.runner.submitAnswer(this.runner.factory.evaluateSpeakRating(this.task, rating), performance.now() - this.startedAt);
      this.$emit('done');
    },
  },
});
</script>

<style scoped>
.step__key {
  display: none;
  margin-right: 6px;
  color: var(--color-text-muted);
  font: 600 0.7rem var(--font-ui);
}

@media (hover: hover) and (pointer: fine) {
  .step__key {
    display: inline;
  }
}

.step__prompt {
  margin: 0;
  text-align: center;
  font-weight: 600;
}

.step__meaning {
  margin: 0;
  text-align: center;
  font-size: 1.6rem;
}

.step__recorder {
  display: flex;
  gap: 10px;
  justify-content: center;
}

.step__ratings {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
</style>
