import { describe, expect, it } from 'vitest';

import {
  ELEMENT_COLOR_PRESETS,
  elementColorValue,
  isElementColor,
  resolveElementColor,
} from './element-colors';

describe('element colors', () => {
  it('содержит обязательные красный и чёрный цвета', () => {
    expect(ELEMENT_COLOR_PRESETS.map(color => color.id)).toEqual(
      expect.arrayContaining(['red', 'black']),
    );
  });

  it('распознаёт только цвета из палитры', () => {
    expect(isElementColor('red')).toBe(true);
    expect(isElementColor('black')).toBe(true);
    expect(isElementColor('pink')).toBe(false);
    expect(isElementColor(undefined)).toBe(false);
  });

  it('возвращает значение цвета палитры', () => {
    expect(elementColorValue('red')).toBe('#f28b82');
    expect(elementColorValue('black')).toBe('#757570');
    expect(elementColorValue(undefined)).toBeUndefined();
  });

  it('наследует цвет группы, если индивидуальный цвет не задан', () => {
    const groups = [{ id: 'group', color: 'red' as const }];
    expect(resolveElementColor(undefined, 'group', groups)).toBe('red');
    expect(resolveElementColor('blue', 'group', groups)).toBe('blue');
    expect(resolveElementColor(undefined, 'missing', groups)).toBeUndefined();
    expect(resolveElementColor(undefined, undefined, groups)).toBeUndefined();
    expect(
      resolveElementColor(undefined, 'group', [{ id: 'group' }]),
    ).toBeUndefined();
  });
});
