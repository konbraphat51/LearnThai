<template>
  <nav class="tab-bar" :aria-label="$t('app.name')">
    <span class="tab-bar__brand" aria-hidden="true">{{ $t('app.name') }}</span>
    <RouterLink v-for="tab in tabs" :key="tab.name" class="tab-bar__item" :to="tab.to" active-class="tab-bar__item--active" exact-active-class="tab-bar__item--active">
      <span class="tab-bar__icon" aria-hidden="true">{{ tab.icon }}</span>
      <span>{{ $t(tab.label) }}</span>
    </RouterLink>
  </nav>
</template>

<script lang="ts">
// Primary navigation: bottom tab bar on phones, left sidebar on wide screens.
import { defineComponent } from 'vue';

export default defineComponent({
  name: 'TabBar',
  data() {
    return {
      tabs: [
        { name: 'home', to: '/', label: 'nav.home', icon: '⌂' },
        { name: 'progress', to: '/progress', label: 'nav.progress', icon: '▤' },
        { name: 'settings', to: '/settings', label: 'nav.settings', icon: '⚙' },
      ],
    };
  },
});
</script>

<style scoped>
.tab-bar {
  position: fixed;
  inset: auto 0 0 0;
  display: flex;
  justify-content: space-around;
  padding: 6px 8px calc(6px + var(--safe-bottom));
  background: var(--color-surface);
  border-top: 1px solid var(--color-border);
  z-index: 10;
}

.tab-bar__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 72px;
  min-height: var(--tap-min);
  padding: 4px 8px;
  border-radius: 10px;
  color: var(--color-text-muted);
  font-size: 0.75rem;
  text-decoration: none;
}

.tab-bar__icon {
  font-size: 1.3rem;
  line-height: 1.2;
}

.tab-bar__item--active {
  color: var(--color-primary);
  font-weight: 700;
}

.tab-bar__brand {
  display: none;
}

@media (hover: hover) and (pointer: fine) {
  .tab-bar__item:hover {
    color: var(--color-primary);
  }
}

@media (min-width: 1024px) {
  .tab-bar {
    position: sticky;
    top: 0;
    order: -1;
    flex-direction: column;
    justify-content: flex-start;
    flex-shrink: 0;
    gap: 4px;
    width: 220px;
    height: 100dvh;
    padding: 24px 12px;
    border-top: none;
    border-right: 1px solid var(--color-border);
  }

  .tab-bar__brand {
    display: block;
    margin: 0 14px 20px;
    font-size: 1.3rem;
    font-weight: 700;
  }

  .tab-bar__item {
    flex-direction: row;
    align-items: center;
    gap: 12px;
    min-width: 0;
    padding: 10px 14px;
    font-size: 0.95rem;
  }

  .tab-bar__item--active {
    background: var(--color-surface-alt);
  }
}
</style>
