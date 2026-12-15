/**
 * @fileoverview Определение языка интерфейса по настройкам браузера.
 */

export const SUPPORTED_LOCALES = ['ru', 'en'] as const;

export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = 'ru';

export function detectLocale(languages: readonly string[]): AppLocale {
  for (const language of languages) {
    const base = language.toLowerCase().split('-')[0];
    if (base === 'ru' || base === 'en') {
      return base;
    }
  }
  return DEFAULT_LOCALE;
}
