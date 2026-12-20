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
    expect(result.code).toContain('G0 Z3.00');
    expect(result.code).toContain('G0 X5.00 Y15.00');
    expect(result.code).toContain('G1 Z1.00 F600');
    expect(result.code).toContain('G1 X15.00 Y15.00');
    expect(result.stats.passes).toBe(2);
    expect(result.stats.drawLengthMm).toBeGreaterThan(20);
    expect(result.warnings).toEqual([]);
  });

  it('использует отдельные скорости рисования и перемещения', () => {
    const svg = svgWith(
      '<path d="M5 5 L15 5" fill="none" stroke="currentColor" stroke-width="1"/>',
    );
    const result = generateGcode(svg, {
      ...createDefaultGcodeSettings(),
      zOffsetMm: 1,
      drawFeedMmMin: 600,
      travelFeedMmMin: 3000,
    });
    expect(result.code).toContain('G0 Z3.00 F3000');
    expect(result.code).toContain('G0 X5.00 Y15.00 F3000');
    expect(result.code).toContain('G1 Z1.00 F600');
    expect(result.code).toContain('draw=600 mm/min, travel=3000 mm/min');
  });

  it('рисует повторяющийся круг дважды без подъёма маркера', () => {
    const settings = {
      ...createDefaultGcodeSettings(),
      startGcode: '',
      endGcode: '',
      invertY: false,
    };
    const circle =
      '<circle cx="10" cy="10" r="2" fill="none" stroke="currentColor" stroke-width="0.4"/>';
    const single = generateGcode(svgWith(circle), settings);
    const repeated = generateGcode(
      svgWith(`<g data-gcode-repeat="2">${circle}</g>`),
      settings,
    );
    const lines = repeated.code.split('\n');
    expect(lines.filter(line => line.startsWith('G1 Z'))).toHaveLength(1);
    expect(lines.filter(line => line.startsWith('G0 X'))).toHaveLength(1);
    expect(lines.filter(line => line.startsWith('G0 Z'))).toHaveLength(2);
    expect(repeated.stats.passes).toBe(2);
    expect(repeated.stats.drawLengthMm).toBeCloseTo(
      single.stats.drawLengthMm * 2,
      1,
    );
  });

  it('добавляет стартовый и конечный G-code вокруг проходов', () => {
    const svg = svgWith(
      '<path d="M5 5 L15 5" fill="none" stroke="currentColor" stroke-width="1"/>',
    );
    const result = generateGcode(svg, {
      ...createDefaultGcodeSettings(),
      startGcode: 'M117 START',
      endGcode: 'M117 END',
    });
    expect(result.code).toContain('M117 START');
    expect(result.code).toContain('M117 END');
    expect(result.code.indexOf('M117 START')).toBeLessThan(
      result.code.indexOf('G21'),
    );
    expect(result.code.indexOf('M117 END')).toBeGreaterThan(
      result.code.indexOf('G1 X15.00 Y15.00'),
    );
    expect(result.code.trim().endsWith('M117 END')).toBe(true);
  });

  it('использует стартовый и конечный G-code по умолчанию', () => {
    const svg = svgWith('');
    const result = generateGcode(svg, createDefaultGcodeSettings());
    expect(result.code).toContain(';--- BambuLab A1 ---');
    expect(result.code).toContain('; --- Завершение ---');
    expect(result.code).toContain('M84');
  });

  it('не инвертирует Y, если опция выключена', () => {
    const svg = svgWith(
      '<path d="M5 5 L15 5" fill="none" stroke="currentColor" stroke-width="1"/>',
    );
    const result = generateGcode(svg, {
      ...createDefaultGcodeSettings(),
      invertY: false,
    });
    expect(result.code).toContain('G1 X15.00 Y5.00');
    expect(result.code).not.toContain('G1 X15.00 Y15.00');
  });

  it('рисует кольцо как замкнутый проход и возвращается в начало', () => {
    const svg = svgWith(
      '<circle cx="10" cy="10" r="0.6" fill="none" stroke="currentColor" stroke-width="0.4"/>',
    );
    const result = generateGcode(svg, {
      ...createDefaultGcodeSettings(),
      invertY: false,
      startGcode: '',
      endGcode: '',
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
    expect(result.code).toContain('G0 Z2.00');
  });

  it('округляет координаты и заголовок до сотых', () => {
    const svg = svgWith(
      '<path d="M5 5 L15 5" fill="none" stroke="currentColor" stroke-width="1"/>',
    );
    const result = generateGcode(svg, {
      ...createDefaultGcodeSettings(),
      zOffsetMm: 1.234,
    });
    expect(result.code).toContain('z-offset=1.23 mm');
    expect(result.code).toContain('G0 Z3.23');
    expect(result.code).not.toContain('1.234');
    expect(result.code).not.toContain('3.234');
    expect(result.code).not.toContain('G0 Z3.234');
  });

  it('отклоняет некорректные настройки', () => {
    expect(() =>
      generateGcode(svgWith(''), {
        ...createDefaultGcodeSettings(),
        penWidthMm: 0,
      }),
    ).toThrow();
    expect(() =>
      generateGcode(svgWith(''), {
        ...createDefaultGcodeSettings(),
        travelFeedMmMin: 0,
      }),
    ).toThrow();
  });
});
