<template>
  <div class="stack">
    <h1 class="progress__title">{{ $t('nav.progress') }}</h1>
    <ProgressSummary />
    <section v-if="diagnoses.length > 0" class="card stack">
      <h2 class="progress__subtitle">{{ $t('progress.diagnosesTitle') }}</h2>
      <ul class="progress__diagnoses">
        <li v-for="diagnosis in diagnoses" :key="diagnosis.lexemeId">
          <span class="thai">{{ diagnosis.thai }}</span> — {{ $t(`progress.pattern.${diagnosis.pattern}`) }}
        </li>
      </ul>
    </section>
    <div class="progress__grid">
      <PerceptionNodeList />
      <div class="stack">
        <ConfusionMatrixTable />
        <RuleMasteryList />
      </div>
    </div>
  </div>
</template>

<script lang="ts">
// Progress dashboard: summary, diagnoses, perception nodes, tone confusions and rule mastery.
import { defineComponent } from 'vue';
import ConfusionMatrixTable from '../Components/Progress/ConfusionMatrixTable.vue';
import PerceptionNodeList from '../Components/Progress/PerceptionNodeList.vue';
import ProgressSummary from '../Components/Progress/ProgressSummary.vue';
import RuleMasteryList from '../Components/Progress/RuleMasteryList.vue';
import { getLearnerStore } from '../Services/LearnerStore.ts';

export default defineComponent({
  name: 'ProgressView',
  components: { ConfusionMatrixTable, PerceptionNodeList, ProgressSummary, RuleMasteryList },
  computed: {
    diagnoses(): { lexemeId: string; thai: string; pattern: string }[] {
      const store = getLearnerStore();
      void store.ui.revision;
      return store
        .createView()
        .listConfirmedDiagnoses()
        .map((diagnosis) => ({ lexemeId: diagnosis.lexemeId, thai: store.index.getLexeme(diagnosis.lexemeId).thai, pattern: diagnosis.pattern }));
    },
  },
});
</script>

<style scoped>
.progress__title {
  margin: 8px 0 0;
  font-size: 1.5rem;
}

.progress__subtitle {
  margin: 0;
  font-size: 1rem;
}

.progress__grid {
  display: grid;
  gap: 12px;
}

@media (min-width: 1024px) {
  .progress__grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
    gap: 20px;
  }
}

.progress__diagnoses {
  margin: 0;
  padding-left: 1.2rem;
}
</style>
