import { describe, expect, it } from 'vitest';

import {
  ELEMENT_COLOR_PRESETS,
  elementColorValue,
  isElementColor,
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
});
