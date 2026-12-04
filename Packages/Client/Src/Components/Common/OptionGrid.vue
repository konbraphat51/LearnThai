<template>
  <div class="options" :class="{ 'options--two': columns === 2 }" role="group">
    <button
      v-for="option in options"
      :key="option.id"
      type="button"
      class="option"
      :class="{
        'option--correct': revealed && option.id === correctId,
        'option--incorrect': revealed && option.id === selectedId && option.id !== correctId,
        'option--dim': revealed && option.id !== correctId && option.id !== selectedId,
      }"
      :disabled="revealed"
      :aria-pressed="option.id === selectedId"
      @click="$emit('select', option.id)"
    >
      <span v-if="option.primary" class="option__primary" :class="option.primaryClass">{{ option.primary }}</span>
      <span v-if="option.secondary" class="option__secondary" :class="option.secondaryClass">{{ option.secondary }}</span>
      <span v-if="option.tertiary" class="option__tertiary muted">{{ option.tertiary }}</span>
    </button>
  </div>
</template>

<script lang="ts">
// Large tappable answer options with correct/incorrect reveal states.
import { defineComponent, type PropType } from 'vue';

/** One option. */
export interface OptionItem {
  /** Option id. */
  id: string;
  /** Main line. */
  primary: string;
  /** Second line. */
  secondary?: string;
  /** Third line. */
  tertiary?: string;
  /** CSS class for the main line (e.g. 'thai'). */
  primaryClass?: string;
  /** CSS class for the second line. */
  secondaryClass?: string;
}

export default defineComponent({
  name: 'OptionGrid',
  props: {
    /** Options to show. */
    options: { type: Array as PropType<OptionItem[]>, required: true },
    /** Selected option id. */
    selectedId: { type: String, default: '' },
    /** Correct option id (used after reveal). */
    correctId: { type: String, default: '' },
    /** Whether the answer is revealed. */
    revealed: { type: Boolean, default: false },
    /** Grid columns on phones. */
    columns: { type: Number, default: 1 },
  },
  emits: ['select'],
});
</script>

<style scoped>
.options {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}

.options--two {
  grid-template-columns: 1fr 1fr;
}

.option {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 64px;
  padding: 10px 12px;
  border-radius: var(--radius);
  border: 2px solid var(--color-border);
  background: var(--color-surface);
  text-align: center;
}

.option:not(:disabled):active {
  transform: scale(0.98);
}

.option__primary {
  font-size: 1.25rem;
  font-weight: 600;
}

.option__secondary {
  font-size: 0.95rem;
}

.option__tertiary {
  font-size: 0.85rem;
}

.option--correct {
  border-color: var(--color-correct);
  background: var(--color-correct-bg);
}

.option--incorrect {
  border-color: var(--color-incorrect);
  background: var(--color-incorrect-bg);
}

.option--dim {
  opacity: 0.55;
}

.option:disabled {
  cursor: default;
  color: inherit;
}
</style>
