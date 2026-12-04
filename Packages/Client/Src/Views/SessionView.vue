<template>
  <SessionShell v-if="runner" :runner="runner" />
  <StartGate v-else :disabled="isPreparing" :message="emptyMessage" @start="startSession" />
</template>

<script lang="ts">
// Daily session: plans five blocks from the learner model after the first tap, then runs them.
import { defineComponent, shallowRef } from 'vue';
import { SeededRandom, SessionPlanner } from '@learnthai/core';
import SessionShell from '../Components/Common/SessionShell.vue';
import StartGate from '../Components/Common/StartGate.vue';
import { createId } from '../Services/IdFactory.ts';
import { getLearnerStore } from '../Services/LearnerStore.ts';
import { SessionRunner } from '../Services/SessionRunner.ts';

export default defineComponent({
  name: 'SessionView',
  components: { SessionShell, StartGate },
  data() {
    return { runner: shallowRef<SessionRunner | null>(null), isPreparing: false, emptyMessage: '' };
  },
  methods: {
    async startSession(): Promise<void> {
      const store = getLearnerStore();
      store.audio.unlockAudio();
      this.isPreparing = true;
      const budget = Number(this.$route.query.minutes ?? store.ui.settings.budgetMinutes);
      const sessionId = createId();
      const { now, day } = store.readClock();
      const plan = new SessionPlanner(store.createView()).planSession(now, day, budget, sessionId, new SeededRandom(sessionId));
      const steps = plan.blocks.flatMap((block) => block.steps.map((step) => ({ step, group: block.kind })));
      if (steps.length === 0) {
        this.emptyMessage = this.$t('session.empty');
        this.isPreparing = false;
        return;
      }
      const runner = new SessionRunner(store, steps, sessionId, false);
      this.runner = runner;
      await this.runner.startSession();
      this.isPreparing = false;
    },
  },
});
</script>
