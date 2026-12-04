<template>
  <section class="summary card">
    <h2 class="summary__title">{{ $t('home.progressTitle') }}</h2>
    <dl class="summary__grid">
      <div v-for="item in items" :key="item.label" class="summary__item">
        <dt class="muted">{{ $t(item.label) }}</dt>
        <dd>{{ item.value }}</dd>
      </div>
    </dl>
  </section>
</template>

<script lang="ts">
// Mastery-oriented counters (contrasts, words, rules, reading) instead of streaks (design principle 7).
import { defineComponent } from 'vue';
import { getLearnerStore } from '../../Services/LearnerStore.ts';

export default defineComponent({
  name: 'ProgressSummary',
  computed: {
    items(): { label: string; value: string }[] {
      const store = getLearnerStore();
      void store.ui.revision;
      const progress = store.createView().computeProgress(store.readClock().day);
      return [
        { label: 'progress.masteredContrasts', value: `${progress.masteredContrasts} / ${progress.activeContrasts}` },
        { label: 'progress.knownWords', value: `${progress.knownWords} / ${progress.introducedWords}` },
        { label: 'progress.masteredRules', value: String(progress.masteredRules) },
        { label: 'progress.textsRead', value: `${progress.textsRead} (${progress.wordsRead})` },
      ];
    },
  },
});
</script>

<style scoped>
.summary__title {
  margin: 0 0 8px;
  font-size: 1rem;
}

.summary__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin: 0;
}

.summary__item dt {
  font-size: 0.8rem;
}

.summary__item dd {
  margin: 0;
  font-size: 1.4rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
