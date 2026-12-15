import { describe, expect, it } from 'vitest';

import { parseComponentDefinition } from './schema';

const validComponent = {
  id: 'example-2-pin',
  name: 'Example 2-pin',
  category: 'passive',
  description: 'Тестовый компонент.',
  sizeMm: { widthMm: 7, heightMm: 4 },
  svg: '<g><rect class="pcb-layer-silk" x="1" y="1" width="2" height="2"/></g>',
  pins: [
    { id: '1', x: 0.8, y: 2, padDiameterMm: 1.6, holeDiameterMm: 0.8 },
    { id: '2', x: 6.2, y: 2, padDiameterMm: 1.6, holeDiameterMm: 0.8 },
  ],
  source: {
    title: 'Example datasheet',
    url: 'https://example.com/datasheet.pdf',
  },
  tags: ['through-hole'],
};

describe('parseComponentDefinition', () => {
  it('возвращает типизированное описание корректного JSON', () => {
    expect(parseComponentDefinition(validComponent, 'example.json')).toEqual(
      validComponent,
    );
  });

  it('требует непустой список выводов', () => {
    expect(() =>
      parseComponentDefinition({ ...validComponent, pins: [] }, 'example.json'),
    ).toThrow('pins');
  });

  it('проверяет категорию', () => {
    expect(() =>
      parseComponentDefinition(
        { ...validComponent, category: 'unknown' },
        'example.json',
      ),
    ).toThrow('категория');
  });

  it('не допускает повторяющиеся идентификаторы выводов', () => {
    expect(() =>
      parseComponentDefinition(
        {
          ...validComponent,
          pins: [validComponent.pins[0], validComponent.pins[0]],
        },
        'example.json',
      ),
    ).toThrow('повторяется');
  });

  it('проверяет, что площадка не выходит за габариты', () => {
    expect(() =>
      parseComponentDefinition(
        {
          ...validComponent,
          pins: [{ ...validComponent.pins[0], x: 10 }],
        },
        'example.json',
      ),
    ).toThrow('за габариты');
  });

  it('требует http(s)-ссылку на источник', () => {
    expect(() =>
      parseComponentDefinition(
        {
          ...validComponent,
          source: { ...validComponent.source, url: 'ftp://example.com' },
        },
        'example.json',
      ),
    ).toThrow('http(s)');
  });

  it('проверяет kebab-case идентификатор', () => {
    expect(() =>
      parseComponentDefinition(
        { ...validComponent, id: 'Example_2pin' },
        'example.json',
      ),
    ).toThrow('kebab-case');
  });
});
