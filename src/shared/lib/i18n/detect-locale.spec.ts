import { describe, expect, it } from 'vitest';

import { detectLocale } from './detect-locale';

describe('detectLocale', () => {
  it('выбирает русский для ru-локали', () => {
    expect(detectLocale(['ru-RU', 'en-US'])).toBe('ru');
  });

  it('выбирает английский для en-локали', () => {
    expect(detectLocale(['en-US', 'ru-RU'])).toBe('en');
  });

  it('пропускает неподдерживаемые языки до первого поддерживаемого', () => {
    expect(detectLocale(['de-DE', 'fr-FR', 'en-GB'])).toBe('en');
  });

  it('возвращает русский по умолчанию', () => {
    expect(detectLocale(['de-DE', 'fr-FR'])).toBe('ru');
    expect(detectLocale([])).toBe('ru');
  });
});
