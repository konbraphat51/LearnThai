<template>
  <div class="gate">
    <button type="button" class="button button--primary gate__button" :disabled="disabled" @click="$emit('start')">{{ $t('session.tapToBegin') }}</button>
    <p class="muted gate__hint">{{ $t('session.tapToBeginHint') }}</p>
    <p v-if="message" class="notice">{{ message }}</p>
  </div>
</template>

<script lang="ts">
// First-tap gate: mobile browsers only allow audio after a user gesture.
import { defineComponent } from 'vue';

export default defineComponent({
  name: 'StartGate',
  props: {
    /** Disable while preparing. */
    disabled: { type: Boolean, default: false },
    /** Optional message (e.g. nothing to practice). */
    message: { type: String, default: '' },
  },
  emits: ['start'],
});
</script>

<style scoped>
.gate {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  margin-top: 30vh;
  text-align: center;
}

.gate__button {
  min-width: 220px;
  min-height: 64px;
  font-size: 1.2rem;
}

.gate__hint {
  margin: 0;
  max-width: 320px;
}
</style>
