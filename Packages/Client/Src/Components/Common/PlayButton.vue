<template>
  <div class="play">
    <button type="button" class="play__button" :class="{ 'play__button--large': large, 'play__button--busy': isPlaying }" :aria-label="$t(hasPlayed ? 'audio.replay' : 'audio.play')" @click="playNow">
      <span aria-hidden="true">{{ isPlaying ? '◉' : '▶' }}</span>
      <span v-if="label" class="play__label">{{ label }}</span>
    </button>
    <p v-if="status === 'blocked'" class="play__hint muted">{{ $t('audio.blocked') }}</p>
    <p v-else-if="status === 'unavailable'" class="play__hint muted">{{ $t('audio.unavailable') }}</p>
  </div>
</template>

<script lang="ts">
// Play/replay control; autoplays when allowed and reports when the first playback ended (RT reference).
import { defineComponent, type PropType } from 'vue';
import type { AudioCue } from '@learnthai/core';
import type { PlaybackResult } from '../../Services/AudioPlayer.ts';
import { listenShortcut } from '../../Services/KeyboardShortcuts.ts';
import { getLearnerStore } from '../../Services/LearnerStore.ts';

export default defineComponent({
  name: 'PlayButton',
  props: {
    /** Audio to play. */
    cue: { type: Object as PropType<AudioCue>, required: true },
    /** Play on mount. */
    autoplay: { type: Boolean, default: false },
    /** Large round style. */
    large: { type: Boolean, default: false },
    /** Optional text label. */
    label: { type: String, default: '' },
    /** Replay with the Space key (one primary player per step). */
    hotkey: { type: Boolean, default: false },
  },
  emits: ['ended'],
  data() {
    return { isPlaying: false, hasPlayed: false, status: 'idle' as PlaybackResult | 'idle', removeShortcut: null as (() => void) | null };
  },
  watch: {
    cue() {
      this.hasPlayed = false;
      if (this.autoplay) void this.playNow();
    },
  },
  mounted() {
    if (this.hotkey) this.removeShortcut = listenShortcut((event) => (event.key === ' ' ? (void this.playNow(), true) : false));
    if (this.autoplay) void this.playNow();
  },
  beforeUnmount() {
    this.removeShortcut?.();
    getLearnerStore().audio.stopAudio();
  },
  methods: {
    async playNow(): Promise<void> {
      const audio = getLearnerStore().audio;
      audio.unlockAudio();
      this.isPlaying = true;
      this.status = await audio.playCue(this.cue);
      this.isPlaying = false;
      if (this.status === 'played' && !this.hasPlayed) {
        this.hasPlayed = true;
        this.$emit('ended', performance.now());
      }
    },
  },
});
</script>

<style scoped>
.play {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.play__button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: var(--tap-min);
  min-height: var(--tap-min);
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-primary);
  font-size: 1rem;
  font-weight: 600;
}

.play__button--large {
  width: 96px;
  height: 96px;
  justify-content: center;
  font-size: 2rem;
  background: var(--color-primary);
  color: var(--color-primary-text);
  border: none;
}

.play__button--busy {
  opacity: 0.8;
}

.play__hint {
  margin: 0;
  font-size: 0.85rem;
  text-align: center;
}
</style>
