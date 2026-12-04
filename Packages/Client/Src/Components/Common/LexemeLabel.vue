<template>
  <div class="lexeme" :class="{ 'lexeme--large': large }">
    <span v-if="display.showThai || forceThai" class="lexeme__thai thai">{{ display.thai }}</span>
    <span v-if="display.showIpa || forceIpa" class="lexeme__ipa ipa">{{ display.ipa }}</span>
    <span v-if="showMeaning" class="lexeme__meaning muted">{{ display.meaning }}</span>
  </div>
</template>

<script lang="ts">
// Shows a word as Thai script and/or IPA (respecting script unlock and per-word fading) plus its meaning.
import { defineComponent } from 'vue';
import { describeLexeme, type LexemeDisplay } from '../../Services/DisplayHelpers.ts';
import { getLearnerStore } from '../../Services/LearnerStore.ts';

export default defineComponent({
  name: 'LexemeLabel',
  props: {
    /** Lexeme id. */
    lexemeId: { type: String, required: true },
    /** Show the meaning. */
    showMeaning: { type: Boolean, default: true },
    /** Always show Thai. */
    forceThai: { type: Boolean, default: false },
    /** Always show IPA. */
    forceIpa: { type: Boolean, default: false },
    /** Large style. */
    large: { type: Boolean, default: false },
  },
  computed: {
    display(): LexemeDisplay {
      return describeLexeme(getLearnerStore(), this.lexemeId);
    },
  },
});
</script>

<style scoped>
.lexeme {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.lexeme__thai {
  font-size: 1.6rem;
}

.lexeme__ipa {
  font-size: 1.1rem;
}

.lexeme--large .lexeme__thai {
  font-size: 2.6rem;
}

.lexeme--large .lexeme__ipa {
  font-size: 1.4rem;
}
</style>
