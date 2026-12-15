import { describe, expect, it } from 'vitest';

import { translate } from './index';
import en from './messages/en';
import ru from './messages/ru';

function flattenEntries(value: unknown, prefix = ''): Array<[string, string]> {
  if (typeof value === 'string') {
    return [[prefix, value]];
  }
  if (typeof value !== 'object' || value === null) {
    return [];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    flattenEntries(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('i18n messages', () => {
  it('содержит одинаковые ключи в русском и английском каталогах', () => {
    const ruKeys = flattenEntries(ru)
      .map(([key]) => key)
      .sort();
    const enKeys = flattenEntries(en)
      .map(([key]) => key)
      .sort();
    expect(enKeys).toEqual(ruKeys);
  });

  it('не содержит пустых переводов', () => {
    for (const [key, value] of [...flattenEntries(ru), ...flattenEntries(en)]) {
      expect(value.trim().length, key).toBeGreaterThan(0);
    }
  });

  it('переводит через глобальный экземпляр vue-i18n', () => {
    expect(translate('schematics.title')).toBe('Схемы');
    expect(translate('editor.elementList.items.trace', { n: 2 })).toBe(
      'Трасса 2',
    );
  });
});
