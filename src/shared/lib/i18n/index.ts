/**
 * @fileoverview Настройка vue-i18n и выбор языка по браузеру.
 */

import { createI18n } from 'vue-i18n';

import en from './messages/en';
import ru from './messages/ru';
import { DEFAULT_LOCALE, detectLocale } from './detect-locale';

function browserLanguages(): string[] {
  if (typeof window === 'undefined') {
    return [];
  }
  return navigator.languages.length > 0
    ? [...navigator.languages]
    : [navigator.language];
}

export const APP_LOCALE = detectLocale(browserLanguages());

export const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: APP_LOCALE,
  fallbackLocale: DEFAULT_LOCALE,
  messages: { ru, en },
});

export function translate(
  key: string,
  named: Record<string, string | number> = {},
): string {
  return i18n.global.t(key, named);
}

export function hasTranslation(key: string): boolean {
  return i18n.global.te(key);
}
