<template>
  <div class="footer">
    <button type="button" class="button button--primary button--block" :disabled="disabled" @click="$emit('next')">{{ label || $t('session.next') }}</button>
  </div>
</template>

<script lang="ts">
// Sticky bottom action button inside thumb reach.
import { defineComponent } from 'vue';

export default defineComponent({
  name: 'StepFooter',
  props: {
    /** Button text (defaults to "Next"). */
    label: { type: String, default: '' },
    /** Disable the button. */
    disabled: { type: Boolean, default: false },
  },
  emits: ['next'],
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
