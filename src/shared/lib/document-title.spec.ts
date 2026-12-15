import { describe, expect, it } from 'vitest';

import { APP_TITLE, formatDocumentTitle } from './document-title';

describe('formatDocumentTitle', () => {
  it('добавляет название схемы к имени приложения', () => {
    expect(formatDocumentTitle('Плата')).toBe(`Плата — ${APP_TITLE}`);
  });

  it('использует имя приложения без схемы', () => {
    expect(formatDocumentTitle()).toBe(APP_TITLE);
    expect(formatDocumentTitle('   ')).toBe(APP_TITLE);
  });

  it('обрезает пробелы в названии схемы', () => {
    expect(formatDocumentTitle('  Плата  ')).toBe(`Плата — ${APP_TITLE}`);
  });
});
