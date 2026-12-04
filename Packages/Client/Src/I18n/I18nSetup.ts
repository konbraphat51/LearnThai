/**
 * vue-i18n setup: English by default with Japanese localization.
 */
import { createI18n } from 'vue-i18n';
import En from './Messages/En.ts';
import Ja from './Messages/Ja.ts';

/** Supported UI languages. */
export type UiLanguage = 'en' | 'ja';

/** The i18n instance. */
export const i18n = createI18n({ legacy: false, globalInjection: true, locale: 'en', fallbackLocale: 'en', messages: { en: En, ja: Ja } });

/** Switches the UI language and the document lang attribute. */
export function applyUiLanguage(language: UiLanguage): void {
  i18n.global.locale.value = language;
  document.documentElement.lang = language;
}
