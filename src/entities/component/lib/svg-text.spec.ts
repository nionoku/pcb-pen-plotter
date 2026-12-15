import { describe, expect, it } from 'vitest';

import { silkTextMarkup } from '@/shared/lib/pcb-markup';

import { materializeTextElements } from './svg-text';

describe('materializeTextElements', () => {
  it('превращает text в путь Hershey с базовой линией SVG', () => {
    const raw =
      '<g><text class="pcb-layer-silk" x="5.88" y="1.75" font-size="1.1" text-anchor="middle" fill="none" stroke="currentColor" stroke-width="0.18">R</text></g>';
    const expected = silkTextMarkup('R', {
      x: 5.88,
      y: 1.2,
      sizeMm: 1.1,
      anchor: 'middle',
      strokeWidthMm: 0.18,
    });
    const converted = materializeTextElements(raw, 'test');
    expect(converted).toBe(`<g>${expected}</g>`);
    expect(converted).not.toContain('<text');
  });

  it('поддерживает несколько текстов и выравнивание по краям', () => {
    const raw =
      '<g><text x="2" y="3" font-size="0.8" text-anchor="start" stroke-width="0.12">5V</text><text x="10" y="3" font-size="0.8" text-anchor="end" stroke-width="0.12">21</text></g>';
    const converted = materializeTextElements(raw, 'test');
    expect(converted).not.toContain('<text');
    expect(converted.match(/pcb-layer-silk/g)?.length).toBe(2);
  });

  it('декодирует XML-мнемоники', () => {
    const converted = materializeTextElements(
      '<g><text x="1" y="2" font-size="1">A &amp; B</text></g>',
      'test',
    );
    expect(converted).not.toContain('&amp;');
    expect(converted).toContain('pcb-layer-silk');
  });

  it('отклоняет поворот через transform у text', () => {
    expect(() =>
      materializeTextElements(
        '<g><text x="1" y="2" font-size="1" transform="rotate(90)">R</text></g>',
        'test',
      ),
    ).toThrow('transform');
  });

  it('отклоняет вложенную разметку', () => {
    expect(() =>
      materializeTextElements(
        '<g><text x="1" y="2" font-size="1"><tspan>R</tspan></text></g>',
        'test',
      ),
    ).toThrow('вложенная');
  });
});
