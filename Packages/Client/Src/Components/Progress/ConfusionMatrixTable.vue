<template>
  <section class="card stack">
    <h2 class="matrix__title">{{ $t('progress.confusionTitle') }}</h2>
    <p v-if="total === 0" class="muted">{{ $t('progress.noData') }}</p>
    <template v-else>
      <div class="matrix__scroll">
        <table class="matrix">
          <thead>
            <tr>
              <th scope="col"></th>
              <th v-for="tone in tones" :key="tone" scope="col">{{ $t(`tones.${tone}`) }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="target in tones" :key="target">
              <th scope="row">{{ $t(`tones.${target}`) }}</th>
              <td v-for="response in tones" :key="response" :class="{ matrix__diag: target === response }" :style="{ '--share': shareOf(target, response) }">{{ countOf(target, response) || '' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h3 class="matrix__subtitle">{{ $t('progress.topConfusions') }}</h3>
      <ul class="matrix__top">
        <li v-for="cell in topConfusions" :key="`${cell.target}-${cell.response}`">{{ $t(`tones.${cell.target}`) }} → {{ $t(`tones.${cell.response}`) }}: {{ cell.count }}</li>
      </ul>
    </template>
  </section>
</template>

<script lang="ts">
// 5x5 tone confusion matrix (row = target, column = answer), shaded by row share.
import { defineComponent } from 'vue';
import { TONES_ALL, listTopConfusions, readConfusion, type ConfusionMatrix, type Tone } from '@learnthai/core';
import { getLearnerStore } from '../../Services/LearnerStore.ts';

export default defineComponent({
  name: 'ConfusionMatrixTable',
  data() {
    return { tones: TONES_ALL as readonly Tone[] };
  },
  computed: {
    matrix(): ConfusionMatrix {
      const store = getLearnerStore();
      void store.ui.revision;
      return store.createView().state.confusion.tone ?? {};
    },
    total(): number {
      return Object.values(this.matrix).reduce((sum, row) => sum + Object.values(row).reduce((a, b) => a + b, 0), 0);
    },
    topConfusions(): { target: string; response: string; count: number }[] {
      return listTopConfusions(this.matrix, 3);
    },
  },
  methods: {
    countOf(target: string, response: string): number {
      return readConfusion(this.matrix, target, response);
    },
    shareOf(target: string, response: string): number {
      const rowTotal = Object.values(this.matrix[target] ?? {}).reduce((a, b) => a + b, 0);
      return rowTotal === 0 ? 0 : this.countOf(target, response) / rowTotal;
    },
  },
});
</script>

<style scoped>
.matrix__title,
.matrix__subtitle {
  margin: 0;
  font-size: 1rem;
}

.matrix__scroll {
  overflow-x: auto;
}

.matrix {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
}

.matrix th,
.matrix td {
  padding: 6px 4px;
  text-align: center;
  border: 1px solid var(--color-border);
}

.matrix td {
  background: color-mix(in srgb, var(--color-incorrect) calc(var(--share) * 100%), transparent);
}

.matrix td.matrix__diag {
  background: color-mix(in srgb, var(--color-correct) calc(var(--share) * 100%), transparent);
}

.matrix__top {
  margin: 0;
  padding-left: 1.2rem;
}
</style>
