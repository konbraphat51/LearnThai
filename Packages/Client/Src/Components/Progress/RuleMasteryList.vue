<template>
  <section class="card stack">
    <h2 class="rules__title">{{ $t('progress.rulesTitle') }}</h2>
    <p v-if="rows.length === 0" class="muted">{{ $t('progress.noData') }}</p>
    <ul v-else class="rules">
      <li v-for="row in rows" :key="row.id" class="rules__row">
        <span class="rules__label">{{ $t(`ruleCases.${row.id}`) }}</span>
        <span class="rules__track"><span :class="{ 'rules__fill--mastered': row.isMastered }" :style="{ width: `${row.pct}%` }"></span></span>
        <span class="rules__value">{{ row.pct }}%</span>
      </li>
    </ul>
  </section>
</template>

<script lang="ts">
// BKT knowledge probability of each introduced tone-rule case.
import { defineComponent } from 'vue';
import { getLearnerStore } from '../../Services/LearnerStore.ts';

export default defineComponent({
  name: 'RuleMasteryList',
  computed: {
    rows(): { id: string; pct: number; isMastered: boolean }[] {
      const store = getLearnerStore();
      void store.ui.revision;
      const view = store.createView();
      return store.index.pack.ruleCases.filter((ruleCase) => ruleCase.id in view.state.introducedRules).map((ruleCase) => ({ id: ruleCase.id, pct: Math.round(view.readBkt(ruleCase.id) * 100), isMastered: view.readBkt(ruleCase.id) >= view.config.bkt.masteryThreshold }));
    },
  },
});
</script>

<style scoped>
.rules__title {
  margin: 0;
  font-size: 1rem;
}

.rules {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.rules__row {
  display: grid;
  grid-template-columns: 1fr 48px;
  grid-template-areas: 'label label' 'track value';
  gap: 4px 8px;
  align-items: center;
  font-size: 0.85rem;
}

.rules__label {
  grid-area: label;
}

.rules__track {
  grid-area: track;
  height: 10px;
  border-radius: 5px;
  background: var(--color-surface-alt);
  overflow: hidden;
}

.rules__track span {
  display: block;
  height: 100%;
  background: var(--color-primary);
  opacity: 0.6;
}

.rules__track .rules__fill--mastered {
  background: var(--color-correct);
  opacity: 0.9;
}

.rules__value {
  grid-area: value;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
</style>
