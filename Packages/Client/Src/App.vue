<template>
  <div class="app" :class="{ 'app--full': isFullScreen }">
    <main class="app__main">
      <p v-if="store.ui.status === 'loading'" class="app__status muted">{{ $t('app.loading') }}</p>
      <p v-else-if="store.ui.status === 'error'" class="app__status notice" role="alert">{{ $t('app.loadError', { error: store.ui.error }) }}</p>
      <RouterView v-else />
    </main>
    <TabBar v-if="!isFullScreen" />
  </div>
</template>

<script lang="ts">
// Root layout: content area plus a bottom tab bar (hidden during sessions).
import { defineComponent } from 'vue';
import TabBar from './Components/Common/TabBar.vue';
import { getLearnerStore } from './Services/LearnerStore.ts';

export default defineComponent({
  name: 'App',
  components: { TabBar },
  data() {
    return { store: getLearnerStore() };
  },
  computed: {
    isFullScreen(): boolean {
      return this.$route.meta.isFullScreen === true;
    },
  },
});
</script>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  padding-top: var(--safe-top);
}

.app__main {
  flex: 1;
  width: 100%;
  max-width: 640px;
  margin: 0 auto;
  padding: 16px 16px calc(88px + var(--safe-bottom));
}

.app--full .app__main {
  padding-bottom: calc(16px + var(--safe-bottom));
}

.app__status {
  margin-top: 40vh;
  text-align: center;
}
</style>
