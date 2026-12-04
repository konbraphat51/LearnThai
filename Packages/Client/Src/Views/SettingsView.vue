<template>
  <div class="stack">
    <h1 class="settings__title">{{ $t('settings.title') }}</h1>
    <div class="settings__grid">
      <section class="card stack">
        <label class="settings__field">
          <span>{{ $t('settings.language') }}</span>
          <select :value="settings.uiLanguage" @change="changeUiLanguage(($event.target as HTMLSelectElement).value)">
            <option value="en">English</option>
            <option value="ja">日本語</option>
          </select>
        </label>
        <label class="settings__field">
          <span>{{ $t('settings.meaningLanguage') }}</span>
          <select :value="settings.meaningLanguage" @change="updateSetting('meaningLanguage', ($event.target as HTMLSelectElement).value)">
            <option value="ja">日本語</option>
            <option value="en">English</option>
          </select>
        </label>
        <label class="settings__field">
          <span>{{ $t('settings.budget') }}</span>
          <select :value="String(settings.budgetMinutes)" @change="updateSetting('budgetMinutes', Number(($event.target as HTMLSelectElement).value))">
            <option v-for="minutes in budgets" :key="minutes" :value="String(minutes)">{{ $t('home.minutes', { n: minutes }) }}</option>
          </select>
        </label>
        <label class="settings__field">
          <span>{{ $t('settings.polite') }}</span>
          <select :value="settings.politeParticle" @change="updateSetting('politeParticle', ($event.target as HTMLSelectElement).value)">
            <option v-for="option in politeOptions" :key="option" :value="option">{{ $t(`settings.politeOptions.${option}`) }}</option>
          </select>
        </label>
      </section>
      <section class="card stack">
        <h2 class="settings__subtitle">{{ $t('settings.data') }}</h2>
        <p class="muted settings__hint">{{ $t('settings.dataHint') }}</p>
        <button type="button" class="button button--block" @click="exportJson">{{ $t('settings.exportJson') }}</button>
        <button type="button" class="button button--block" @click="exportCsv">{{ $t('settings.exportCsv') }}</button>
        <label class="button button--block settings__import">
          {{ $t('settings.import') }}
          <input type="file" accept="application/json,.json" class="visually-hidden" @change="importJson" />
        </label>
        <p v-if="message" class="notice" role="status">{{ message }}</p>
        <button type="button" class="button button--block settings__danger" @click="resetData">{{ $t('settings.reset') }}</button>
      </section>
    </div>
    <section class="card stack">
      <h2 class="settings__subtitle">{{ $t('settings.about') }}</h2>
      <p class="muted settings__hint">{{ $t('settings.version', { app: appVersion, pack: store.ui.packVersion, events: store.ui.eventCount, recordings }) }}</p>
      <p class="muted settings__hint">{{ $t('settings.learnerId', { id: settings.learnerId }) }}</p>
      <p v-if="!isStandalone" class="muted settings__hint">{{ $t('settings.install') }}</p>
    </section>
  </div>
</template>

<script lang="ts">
// Settings: languages, session length, polite particle, data export/import/reset and app info.
import { defineComponent } from 'vue';
import { applyUiLanguage, type UiLanguage } from '../I18n/I18nSetup.ts';
import { saveTextFile } from '../Services/FileTransfer.ts';
import { APP_VERSION, getLearnerStore, type AppSettings } from '../Services/LearnerStore.ts';

export default defineComponent({
  name: 'SettingsView',
  data() {
    return { store: getLearnerStore(), budgets: [10, 15, 20, 30, 45], politeOptions: ['khrap', 'kha', 'unset'], appVersion: APP_VERSION, recordings: 0, message: '', isStandalone: window.matchMedia('(display-mode: standalone)').matches };
  },
  computed: {
    settings(): AppSettings {
      return this.store.ui.settings;
    },
  },
  async mounted() {
    this.recordings = await this.store.countRecordings();
  },
  methods: {
    async updateSetting<K extends keyof AppSettings>(key: K, value: unknown): Promise<void> {
      await this.store.updateSettings({ [key]: value } as Partial<AppSettings>);
    },
    async changeUiLanguage(value: string): Promise<void> {
      applyUiLanguage(value as UiLanguage);
      await this.updateSetting('uiLanguage', value);
    },
    buildFileStem(): string {
      return `learnthai-${this.settings.learnerId}-${new Date().toISOString().slice(0, 10)}`;
    },
    async exportJson(): Promise<void> {
      await saveTextFile(`${this.buildFileStem()}.json`, this.store.exportEventsJson(), 'application/json');
    },
    async exportCsv(): Promise<void> {
      await saveTextFile(`${this.buildFileStem()}.csv`, this.store.exportEventsCsv(), 'text/csv');
    },
    async importJson(event: Event): Promise<void> {
      const input = event.target as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;
      try {
        const added = await this.store.importEventsJson(await file.text());
        this.message = this.$t('settings.imported', { n: added });
      } catch (error) {
        this.message = (error as Error).message;
      } finally {
        input.value = '';
      }
    },
    async resetData(): Promise<void> {
      if (!window.confirm(this.$t('settings.resetConfirm'))) return;
      await this.store.resetLearningData();
      this.recordings = 0;
    },
  },
});
</script>

<style scoped>
.settings__title {
  margin: 8px 0 0;
  font-size: 1.5rem;
}

.settings__subtitle {
  margin: 0;
  font-size: 1rem;
}

.settings__hint {
  margin: 0;
  font-size: 0.85rem;
  overflow-wrap: anywhere;
}

.settings__field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: var(--tap-min);
}

.settings__field select {
  min-height: 40px;
  max-width: 55%;
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  font-size: 16px;
}

.settings__import {
  position: relative;
}

.settings__grid {
  display: grid;
  gap: 12px;
}

@media (min-width: 1024px) {
  .settings__grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
    gap: 20px;
  }
}

.settings__danger {
  color: var(--color-incorrect);
  border-color: var(--color-incorrect);
}
</style>
