<template>
  <div class="shell">
    <header class="shell__header">
      <button type="button" class="shell__quit" @click="quitSession">{{ $t('session.quit') }}</button>
      <span class="shell__group">{{ groupLabel }}</span>
      <span class="shell__count muted">{{ $t('session.stepOf', { n: Math.min(runner.position + 1, runner.steps.length), total: runner.steps.length }) }}</span>
    </header>
    <div class="shell__bar" role="progressbar" :aria-valuenow="runner.position" :aria-valuemax="runner.steps.length"><span :style="{ width: `${progressPercent}%` }"></span></div>
    <StepHost v-if="runner.current" :step="runner.current.step" :position="runner.position" :runner="runner" @done="advance" />
    <p v-if="runner.current" class="shell__keys muted">{{ $t('session.keyboardHint') }}</p>
    <div v-else class="card stack shell__summary">
      <h2>{{ $t(runner.isAssessment ? 'session.assessmentFinished' : 'session.finished') }}</h2>
      <p v-if="scored.length > 0">{{ $t('session.accuracy', { pct: accuracyPercent }) }} · {{ $t('session.answered', { n: scored.length }) }}</p>
      <ul v-if="sectionRows.length > 1" class="shell__sections">
        <li v-for="row in sectionRows" :key="row.group">{{ $t(`session.blocks.${row.group}`) }}: {{ row.pct }}% ({{ row.n }})</li>
      </ul>
      <RouterLink class="button button--primary button--block" to="/">{{ $t('session.home') }}</RouterLink>
    </div>
  </div>
</template>

<script lang="ts">
// Running-session chrome: block label, progress, the current step and the end-of-session summary.
import { defineComponent, type PropType } from 'vue';
import StepHost from '../Steps/StepHost.vue';
import type { SessionRunner, StepOutcome } from '../../Services/SessionRunner.ts';

export default defineComponent({
  name: 'SessionShell',
  components: { StepHost },
  props: {
    /** Session runner. */
    runner: { type: Object as PropType<SessionRunner>, required: true },
  },
  computed: {
    groupLabel(): string {
      const group = this.runner.current?.group;
      return group ? this.$t(`session.blocks.${group}`) : '';
    },
    progressPercent(): number {
      return this.runner.steps.length === 0 ? 100 : Math.round((this.runner.position / this.runner.steps.length) * 100);
    },
    scored(): StepOutcome[] {
      return this.runner.outcomes.filter((outcome) => outcome.isCorrect !== null);
    },
    accuracyPercent(): number {
      return this.scored.length === 0 ? 0 : Math.round((this.scored.filter((outcome) => outcome.isCorrect).length / this.scored.length) * 100);
    },
    sectionRows(): { group: string; pct: number; n: number }[] {
      const groups = new Map<string, StepOutcome[]>();
      for (const outcome of this.scored) if (outcome.section) groups.set(outcome.section, [...(groups.get(outcome.section) ?? []), outcome]);
      return [...groups.entries()].map(([group, outcomes]) => ({ group, n: outcomes.length, pct: Math.round((outcomes.filter((outcome) => outcome.isCorrect).length / outcomes.length) * 100) }));
    },
  },
  methods: {
    async advance(): Promise<void> {
      await this.runner.advanceStep();
      window.scrollTo({ top: 0 });
    },
    async quitSession(): Promise<void> {
      if (this.runner.isFinished || window.confirm(this.$t('session.quitConfirm'))) {
        await this.runner.finishSession();
        void this.$router.push('/');
      }
    },
  },
});
</script>

<style scoped>
.shell {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.shell__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.shell__quit {
  min-height: 40px;
  padding: 4px 12px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface);
}

.shell__group {
  font-weight: 700;
}

.shell__count {
  font-variant-numeric: tabular-nums;
  font-size: 0.9rem;
}

.shell__bar {
  height: 6px;
  border-radius: 3px;
  background: var(--color-surface-alt);
  overflow: hidden;
}

.shell__bar span {
  display: block;
  height: 100%;
  background: var(--color-primary);
  transition: width 0.2s;
}

.shell__keys {
  display: none;
  margin: 0;
  font-size: 0.8rem;
  text-align: center;
}

@media (hover: hover) and (pointer: fine) {
  .shell__keys {
    display: block;
  }
}

.shell__summary {
  margin-top: 24px;
  text-align: center;
}

.shell__summary h2,
.shell__summary p {
  margin: 0;
}

.shell__sections {
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
