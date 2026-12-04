<template>
  <div class="home stack">
    <header class="home__header">
      <h1 class="home__title">{{ $t('app.name') }}</h1>
      <p class="muted home__stage">{{ $t('home.stage', { n: stage }) }} · {{ $t(`home.stageNames.${stage}`) }}</p>
    </header>
    <p v-if="!hasThaiVoice" class="notice">{{ $t('home.noThaiVoice') }}</p>
    <p v-if="isDraftContent" class="notice">{{ $t('home.draftContent') }}</p>
    <div class="home__body">
      <div class="home__primary stack">
        <div class="card stack">
          <div class="home__budget" role="radiogroup" :aria-label="$t('settings.budget')">
            <button v-for="minutes in budgets" :key="minutes" type="button" role="radio" class="home__budget-option" :class="{ 'home__budget-option--active': budget === minutes }" :aria-checked="budget === minutes" @click="chooseBudget(minutes)">{{ $t('home.minutes', { n: minutes }) }}</button>
          </div>
          <RouterLink class="button button--primary button--block home__start" :to="{ path: '/session', query: { minutes: String(budget) } }">{{ $t('home.start') }}</RouterLink>
          <p class="muted home__due">{{ $t('home.dueToday', { n: dueCount }) }}</p>
        </div>
        <div v-if="isAssessmentDue" class="card stack">
          <p class="home__assessment">{{ $t('home.assessmentDue') }}</p>
          <RouterLink class="button button--block" to="/assessment">{{ $t('home.takeAssessment') }}</RouterLink>
        </div>
      </div>
      <ProgressSummary />
    </div>
  </div>
</template>

<script lang="ts">
// Home: stage, session start with length choice, assessment reminder and mastery-based progress.
import { defineComponent } from 'vue';
import ProgressSummary from '../Components/Progress/ProgressSummary.vue';
import { getLearnerStore } from '../Services/LearnerStore.ts';

export default defineComponent({
  name: 'HomeView',
  components: { ProgressSummary },
  data() {
    return { store: getLearnerStore(), budgets: [15, 20, 30], hasThaiVoice: true };
  },
  computed: {
    budget(): number {
      return this.store.ui.settings.budgetMinutes;
    },
    stage(): number {
      void this.store.ui.revision;
      return this.store.createView().computeStage(new Date());
    },
    dueCount(): number {
      void this.store.ui.revision;
      return this.store.createView().listDueCards(new Date()).length;
    },
    isAssessmentDue(): boolean {
      void this.store.ui.revision;
      return this.store.createView().checkAssessmentDue(this.store.readClock().day);
    },
    isDraftContent(): boolean {
      return this.store.index.pack.lexemes.some((lexeme) => lexeme.review.state !== 'human-reviewed');
    },
  },
  mounted() {
    // voices load asynchronously on most browsers
    const check = (): void => {
      this.hasThaiVoice = this.store.audio.checkThaiVoiceAvailable() || this.store.index.pack.audioClips.length > 0;
    };
    setTimeout(check, 800);
  },
  methods: {
    chooseBudget(minutes: number): void {
      void this.store.updateSettings({ budgetMinutes: minutes });
    },
  },
});
</script>

<style scoped>
.home__header {
  text-align: center;
}

.home__title {
  margin: 8px 0 0;
  font-size: 1.8rem;
}

.home__stage,
.home__due,
.home__assessment {
  margin: 0;
  text-align: center;
}

.home__budget {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.home__budget-option {
  min-height: var(--tap-min);
  border-radius: var(--radius);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
}

.home__budget-option--active {
  border: 2px solid var(--color-primary);
  color: var(--color-primary);
  font-weight: 700;
}

.home__body {
  display: grid;
  gap: 12px;
}

@media (min-width: 1024px) {
  .home__body {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
    gap: 20px;
  }
}

.home__start {
  min-height: 60px;
  font-size: 1.15rem;
}
</style>
