import { describe, expect, it } from 'vitest';

import { createDefaultGcodeSettings } from '../model/defaults';
import { generateGcode } from './generate-gcode';

function svgWith(content: string, width = 20, height = 20): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">${content}</svg>`;
}

describe('generateGcode', () => {
  it('формирует заголовок, Z-offset, Y-инверсию и проходы для линии', () => {
    const svg = svgWith(
      '<path d="M5 5 L15 5" fill="none" stroke="currentColor" stroke-width="1"/>',
    );
    const settings = {
      ...createDefaultGcodeSettings(),
      zOffsetMm: 1,
      drawFeedMmMin: 600,
    };
    const result = generateGcode(svg, settings);
    expect(result.code).toContain('G21');
    expect(result.code).toContain('G90');
    expect(result.code).toContain('G17');
    expect(result.code).toContain('G0 Z3.000');
    expect(result.code).toContain('G0 X5.000 Y15.000');
    expect(result.code).toContain('G1 Z1.000 F600');
    expect(result.code).toContain('G1 X15.000 Y15.000');
    expect(result.stats.passes).toBe(2);
    expect(result.stats.drawLengthMm).toBeGreaterThan(20);
    expect(result.warnings).toEqual([]);
  });

  it('не инвертирует Y, если опция выключена', () => {
    const svg = svgWith(
      '<path d="M5 5 L15 5" fill="none" stroke="currentColor" stroke-width="1"/>',
    );
    const result = generateGcode(svg, {
      ...createDefaultGcodeSettings(),
      invertY: false,
    });
    expect(result.code).toContain('G1 X15.000 Y5.000');
    expect(result.code).not.toContain('G1 X15.000 Y15.000');
  });

  it('рисует кольцо как замкнутый проход и возвращается в начало', () => {
    const svg = svgWith(
      '<circle cx="10" cy="10" r="0.6" fill="none" stroke="currentColor" stroke-width="0.4"/>',
    );
    const result = generateGcode(svg, {
      ...createDefaultGcodeSettings(),
      invertY: false,
    });
    expect(result.stats.passes).toBe(1);
    const lines = result.code.split('\n');
    const travelLines = lines.filter(line => line.startsWith('G0 X'));
    const drawLines = lines.filter(line => line.startsWith('G1 X'));
    const last = drawLines[drawLines.length - 1];
    const start = travelLines[travelLines.length - 1];
    expect(last?.split(' ').slice(1, 3)).toEqual(start?.split(' ').slice(1, 3));
  });

  it('возвращает безопасный файл для пустого макета', () => {
    const result = generateGcode(svgWith(''), createDefaultGcodeSettings());
    expect(result.stats.passes).toBe(0);
    expect(result.code).toContain('; Нет элементов для печати');
    expect(result.code).toContain('G0 Z2.000');
  });

  it('отклоняет некорректные настройки', () => {
    expect(() =>
      generateGcode(svgWith(''), {
        ...createDefaultGcodeSettings(),
        penWidthMm: 0,
      }),
    ).toThrow();
  });
});
