<template>
  <section class="card stack">
    <h2 class="list__title">{{ $t('progress.perceptionTitle') }}</h2>
    <p class="muted list__hint">{{ $t('progress.perceptionHint') }}</p>
    <ul class="list">
      <li v-for="row in rows" :key="row.nodeId" class="list__row">
        <div class="list__label">
          <span>{{ row.label }}</span>
          <span class="muted list__meta"
            >{{ $t(`progress.level.${row.level}`) }} · {{ $t('progress.trials', { n: row.trials }) }}<template v-if="row.trials > 0"> · {{ $t('progress.talkers', { n: row.talkerStage + 1 }) }}</template></span
          >
        </div>
        <div class="list__track" :aria-label="`${row.label} ${row.meanPct}%`">
          <span class="list__fill" :class="{ 'list__fill--mastered': row.isMastered }" :style="{ width: `${row.meanPct}%` }"></span>
          <span class="list__ci" :style="{ left: `${row.lowerPct}%`, width: `${row.upperPct - row.lowerPct}%` }"></span>
          <span class="list__threshold" style="left: 80%"></span>
        </div>
        <span class="list__value">{{ row.meanPct }}%{{ row.isMastered ? ' ✓' : '' }}</span>
      </li>
    </ul>
  </section>
</template>

<script lang="ts">
// Perception nodes with posterior mean, 90% credible interval and mastery status.
import { defineComponent } from 'vue';
import { parsePerceptionNodeId } from '@learnthai/core';
import { getLearnerStore } from '../../Services/LearnerStore.ts';

/** One displayed row. */
interface NodeRow {
  nodeId: string;
  label: string;
  level: string;
  trials: number;
  talkerStage: number;
  meanPct: number;
  lowerPct: number;
  upperPct: number;
  isMastered: boolean;
}

export default defineComponent({
  name: 'PerceptionNodeList',
  computed: {
    rows(): NodeRow[] {
      const store = getLearnerStore();
      void store.ui.revision;
      const view = store.createView();
      const { day } = store.readClock();
      return view.listActivePerceptionNodes(day).map((node) => {
        const summary = view.summarizePerceptionNode(node.nodeId, day);
        const { contrast, level } = parsePerceptionNodeId(node.nodeId);
        const label =
          node.dimension === 'tone'
            ? contrast
                .replace('tone:', '')
                .split('-')
                .map((tone) => this.$t(`tones.${tone}`))
                .join(' – ')
            : (contrast.split(':')[1]?.replace(/-/g, ' / ') ?? contrast);
        return { nodeId: node.nodeId, label, level, trials: summary.trials, talkerStage: view.state.perception[node.nodeId]?.talkerStage ?? 0, meanPct: Math.round(summary.mean * 100), lowerPct: Math.round(summary.lower * 100), upperPct: Math.round(summary.upper * 100), isMastered: view.checkNodeMastered(node.nodeId, day) };
      });
    },
  },
});
</script>

<style scoped>
.list__title {
  margin: 0;
  font-size: 1rem;
}

.list__hint {
  margin: 0;
  font-size: 0.8rem;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.list__row {
  display: grid;
  grid-template-columns: 1fr 52px;
  grid-template-areas: 'label label' 'track value';
  gap: 4px 8px;
  align-items: center;
}

.list__label {
  grid-area: label;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.9rem;
}

.list__meta {
  font-size: 0.75rem;
  text-align: right;
}

.list__track {
  grid-area: track;
  position: relative;
  height: 12px;
  border-radius: 6px;
  background: var(--color-surface-alt);
}

.list__fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 6px;
  background: var(--color-primary);
  opacity: 0.55;
}

.list__fill--mastered {
  background: var(--color-correct);
  opacity: 0.85;
}

.list__ci {
  position: absolute;
  top: 5px;
  height: 2px;
  background: var(--color-text);
}

.list__threshold {
  position: absolute;
  top: -2px;
  bottom: -2px;
  width: 1px;
  background: var(--color-text-muted);
}

.list__value {
  grid-area: value;
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
</style>
