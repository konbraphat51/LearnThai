<template>
  <section class="step stack">
    <p class="step__prompt">{{ $t('record.prompt') }}</p>
    <div class="card">
      <LexemeLabel :lexeme-id="step.lexemeId" large />
    </div>
    <p v-if="!canRecord" class="notice">{{ $t('speak.noMic') }}</p>
    <div v-else class="step__recorder">
      <button type="button" class="button" :class="{ 'button--primary': !isRecording }" @click="toggleRecording">{{ $t(isRecording ? 'speak.stop' : 'speak.record') }}</button>
      <button v-if="recording" type="button" class="button" @click="playMine">{{ $t('speak.playMine') }}</button>
    </div>
    <p v-if="recording" class="muted step__saved">{{ $t('record.saved') }}</p>
    <StepFooter :label="recording ? $t('session.next') : $t('record.skip')" :disabled="isRecording" @next="finishRecording" />
  </section>
</template>

<script lang="ts">
// Production assessment: read a fixed word aloud; the recording stays on the device for later blind native-speaker rating.
import { defineComponent, markRaw, type PropType } from 'vue';
import type { SessionStep } from '@learnthai/core';
import LexemeLabel from '../Common/LexemeLabel.vue';
import StepFooter from '../Common/StepFooter.vue';
import { AudioRecorder, checkRecordingSupported } from '../../Services/AudioRecorder.ts';
import { getLearnerStore } from '../../Services/LearnerStore.ts';
import type { SessionRunner } from '../../Services/SessionRunner.ts';

type RecordStepData = Extract<SessionStep, { type: 'record' }>;

export default defineComponent({
  name: 'RecordStep',
  components: { LexemeLabel, StepFooter },
  props: {
    /** Record step. */
    step: { type: Object as PropType<RecordStepData>, required: true },
    /** Session runner. */
    runner: { type: Object as PropType<SessionRunner>, required: true },
  },
  emits: ['done'],
  data() {
    return { isRecording: false, recording: null as Blob | null, recorder: markRaw(new AudioRecorder()), canRecord: checkRecordingSupported() };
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
    async finishRecording(): Promise<void> {
      await this.runner.submitRecording(this.step.lexemeId, this.recording);
      this.$emit('done');
    },
  },
});
</script>

<style scoped>
.step__prompt,
.step__saved {
  margin: 0;
  text-align: center;
}

.step__recorder {
  display: flex;
  gap: 10px;
  justify-content: center;
}
</style>
