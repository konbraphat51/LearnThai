<template>
  <div class="feedback" :class="isCorrect ? 'feedback--correct' : 'feedback--incorrect'" role="status" aria-live="polite">
    <strong>{{ $t(isCorrect ? 'feedback.correct' : 'feedback.incorrect') }}</strong>
    <slot />
  </div>
</template>

<script lang="ts">
// Correct/incorrect banner with room for explanations.
import { defineComponent } from 'vue';

export default defineComponent({
  name: 'FeedbackPanel',
  props: {
    /** Whether the answer was correct. */
    isCorrect: { type: Boolean, required: true },
  },
});
</script>

<style scoped>
.feedback {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border-radius: var(--radius);
}

.feedback--correct {
  background: var(--color-correct-bg);
  color: var(--color-correct);
}

.feedback--incorrect {
  background: var(--color-incorrect-bg);
  color: var(--color-incorrect);
}

.feedback :deep(p) {
  margin: 0;
  color: var(--color-text);
}
</style>
