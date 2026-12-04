<template>
  <div class="options" :class="{ 'options--two': columns === 2 }" role="group">
    <button
      v-for="(option, index) in options"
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
      <kbd v-if="index < 9" class="option__key" aria-hidden="true">{{ index + 1 }}</kbd>
      <span v-if="option.primary" class="option__primary" :class="option.primaryClass">{{ option.primary }}</span>
      <span v-if="option.secondary" class="option__secondary" :class="option.secondaryClass">{{ option.secondary }}</span>
      <span v-if="option.tertiary" class="option__tertiary muted">{{ option.tertiary }}</span>
    </button>
  </div>
</template>

<script lang="ts">
// Large tappable answer options with correct/incorrect reveal states.
import { defineComponent, type PropType } from 'vue';
import { listenShortcut, readDigitIndex } from '../../Services/KeyboardShortcuts.ts';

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
  data() {
    return { removeShortcut: null as (() => void) | null };
  },
  mounted() {
    this.removeShortcut = listenShortcut((event) => {
      const index = readDigitIndex(event);
      const option = index === null ? undefined : this.options[index];
      if (this.revealed || !option) return false;
      this.$emit('select', option.id);
      return true;
    });
  },
  beforeUnmount() {
    this.removeShortcut?.();
  },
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
  position: relative;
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

.option__key {
  display: none;
  position: absolute;
  top: 6px;
  left: 8px;
  min-width: 20px;
  padding: 0 5px;
  border: 1px solid var(--color-border);
  border-radius: 5px;
  color: var(--color-text-muted);
  font: 600 0.7rem/18px var(--font-ui);
}

@media (hover: hover) and (pointer: fine) {
  .option__key {
    display: block;
  }

  .option:not(:disabled):hover {
    border-color: var(--color-primary);
  }
}

@media (min-width: 1024px) {
  .options {
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  }

  .options--two {
    grid-template-columns: 1fr 1fr;
  }
}

.option:disabled {
  cursor: default;
  color: inherit;
}
</style>
