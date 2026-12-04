<template>
  <SessionShell v-if="runner" :runner="runner" />
  <StartGate v-else :disabled="isPreparing" :message="emptyMessage" @start="startAssessment" />
</template>

<script lang="ts">
// Biweekly progress check with held-out talkers and items; its answers never update the learner model.
import { defineComponent, shallowRef } from 'vue';
import { AssessmentBuilder, SeededRandom } from '@learnthai/core';
import SessionShell from '../Components/Common/SessionShell.vue';
import StartGate from '../Components/Common/StartGate.vue';
import { createId } from '../Services/IdFactory.ts';
import { getLearnerStore } from '../Services/LearnerStore.ts';
import { SessionRunner } from '../Services/SessionRunner.ts';

export default defineComponent({
  name: 'AssessmentView',
  components: { SessionShell, StartGate },
  data() {
    return { runner: shallowRef<SessionRunner | null>(null), isPreparing: false, emptyMessage: '' };
  },
  methods: {
    async startAssessment(): Promise<void> {
      const store = getLearnerStore();
      store.audio.unlockAudio();
      this.isPreparing = true;
      const sessionId = createId();
      const { now, day } = store.readClock();
      const sections = new AssessmentBuilder(store.createView()).buildAssessment(now, day, new SeededRandom(sessionId));
      const steps = sections.flatMap((section) => section.steps.map((step) => ({ step, group: section.id })));
      if (steps.length === 0) {
        this.emptyMessage = this.$t('session.empty');
        this.isPreparing = false;
        return;
      }
      this.runner = new SessionRunner(store, steps, sessionId, true);
      await this.runner.startSession();
      this.isPreparing = false;
    },
  },
});
</script>
