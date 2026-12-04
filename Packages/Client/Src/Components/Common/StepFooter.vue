<template>
  <div class="footer">
    <button type="button" class="button button--primary button--block" :disabled="disabled" @click="$emit('next')">{{ label || $t('session.next') }}</button>
  </div>
</template>

<script lang="ts">
// Sticky bottom action button inside thumb reach.
import { defineComponent } from 'vue';
import { listenShortcut } from '../../Services/KeyboardShortcuts.ts';

export default defineComponent({
  name: 'StepFooter',
  props: {
    /** Button text (defaults to "Next"). */
    label: { type: String, default: '' },
    /** Disable the button. */
    disabled: { type: Boolean, default: false },
  },
  emits: ['next'],
  data() {
    return { removeShortcut: null as (() => void) | null };
  },
  mounted() {
    this.removeShortcut = listenShortcut((event) => {
      if (event.key !== 'Enter' || this.disabled) return false;
      this.$emit('next');
      return true;
    });
  },
  beforeUnmount() {
    this.removeShortcut?.();
  },
});
</script>

<style scoped>
.footer {
  position: sticky;
  bottom: calc(8px + var(--safe-bottom));
  padding-top: 8px;
  background: linear-gradient(to bottom, transparent, var(--color-bg) 30%);
}
</style>
