import { describe, expect, it } from 'vitest';

import { createSchematic } from './defaults';
import { parseSchematic } from './schema';
import type { Point } from './types';

const points: Point[] = [
  { x: 0, y: 0 },
  { x: 5, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 5 },
  { x: 10, y: 10 },
];

describe('parseSchematic', () => {
  it('сохраняет индивидуальные фаски углов', () => {
    const raw = createSchematic('Фаски');
    raw.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points,
        cornerChamfers: [2, null, 4],
      },
    ];
    const parsed = parseSchematic(raw);
    expect(parsed?.elements[0]).toMatchObject({
      kind: 'trace',
      cornerChamfers: [2, null, 4],
    });
  });

  it('сохраняет состояние зеркального выравнивания', () => {
    const alignment = {
      sourcePoints: points,
      sourceCornerChamfers: [1.5],
      mirrored: true,
    };
    const raw = createSchematic('Выравнивание');
    raw.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points,
        alignment,
      },
    ];
    const parsed = parseSchematic(raw);
    expect(parsed?.elements[0]).toMatchObject({
      kind: 'trace',
      alignment,
    });
  });

  it('сохраняет индивидуальную ширину линии и окантовку пина', () => {
    const raw = createSchematic('Размеры');
    raw.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points,
        widthMm: 2.5,
      },
      {
        kind: 'pin',
        id: 'pin',
        x: 3,
        y: 4,
        outlineWidthMm: 0.3,
      },
    ];
    const parsed = parseSchematic(raw);
    expect(parsed?.elements[0]).toMatchObject({
      kind: 'trace',
      widthMm: 2.5,
    });
    expect(parsed?.elements[1]).toEqual({
      kind: 'pin',
      id: 'pin',
      x: 3,
      y: 4,
      outlineWidthMm: 0.3,
    });
  });

  it('сохраняет цвета трассы, пина и точки', () => {
    const raw = createSchematic('Цвета');
    raw.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points,
        color: 'red',
      },
      {
        kind: 'pin',
        id: 'pin',
        x: 3,
        y: 4,
        color: 'black',
      },
      {
        kind: 'dot',
        id: 'dot',
        x: 1,
        y: 2,
        color: 'blue',
      },
    ];
    const parsed = parseSchematic(raw);
    expect(parsed?.elements).toMatchObject([
      { kind: 'trace', color: 'red' },
      { kind: 'pin', color: 'black' },
      { kind: 'dot', color: 'blue' },
    ]);
  });

  it('отбрасывает неизвестный цвет', () => {
    const raw = createSchematic('Цвета');
    raw.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points,
        color: 'pink',
      } as never,
    ];
    const parsed = parseSchematic(raw);
    const trace = parsed?.elements[0];
    expect(trace?.kind === 'trace' ? trace.color : undefined).toBeUndefined();
  });

  it('сохраняет точку-цель', () => {
    const raw = createSchematic('Точка');
    raw.elements = [{ kind: 'dot', id: 'dot', x: 1.5, y: 2.5 }];
    const parsed = parseSchematic(raw);
    expect(parsed?.elements[0]).toEqual({
      kind: 'dot',
      id: 'dot',
      x: 1.5,
      y: 2.5,
    });
  });

  it('сохраняет привязки концов трассы', () => {
    const raw = createSchematic('Привязки');
    raw.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points,
        startAttachment: { kind: 'pin', elementId: 'pin-1' },
        endAttachment: {
          kind: 'component-pin',
          componentId: 'component-1',
          pinId: '2',
        },
      },
    ];
    const parsed = parseSchematic(raw);
    expect(parsed?.elements[0]).toMatchObject({
      kind: 'trace',
      startAttachment: { kind: 'pin', elementId: 'pin-1' },
      endAttachment: {
        kind: 'component-pin',
        componentId: 'component-1',
        pinId: '2',
      },
    });
  });

  it('отбрасывает некорректные привязки', () => {
    const raw = createSchematic('Привязки');
    raw.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points,
        startAttachment: { kind: 'pin', elementId: '' },
        endAttachment: { kind: 'pin', elementId: 'ok' },
      },
    ];
    const parsed = parseSchematic(raw);
    expect(parsed?.elements[0]).toMatchObject({
      kind: 'trace',
      endAttachment: { kind: 'pin', elementId: 'ok' },
    });
    const trace = parsed?.elements[0];
    expect(
      trace?.kind === 'trace' ? trace.startAttachment : undefined,
    ).toBeUndefined();
  });

  it('отбрасывает лишние и некорректные значения фасок', () => {
    const raw = createSchematic('Фаски');
    raw.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points,
        cornerChamfers: [2, -1, 3, 4, 5],
      },
    ];
    const parsed = parseSchematic(raw);
    expect(parsed?.elements[0]).toMatchObject({
      kind: 'trace',
      cornerChamfers: [2, null, 3],
    });
  });

  it('сохраняет выбор слоёв G-code и включает все слои для старых схем', () => {
    const raw = createSchematic('Слои');
    raw.gcode.layers = {
      layout: false,
      silkscreen: false,
    };
    const parsed = parseSchematic(raw);
    expect(parsed?.gcode.layers).toEqual({
      layout: false,
      silkscreen: false,
    });

    const legacy = JSON.parse(JSON.stringify(createSchematic('Старая'))) as {
      gcode: Record<string, unknown>;
    };
    delete legacy.gcode['layers'];
    const parsedLegacy = parseSchematic(legacy);
    expect(parsedLegacy?.gcode.layers).toEqual({
      layout: true,
      silkscreen: true,
    });

    const legacyThreeLayers = JSON.parse(
      JSON.stringify(createSchematic('Старая трёхслойная')),
    ) as { gcode: Record<string, unknown> };
    legacyThreeLayers.gcode['layers'] = {
      layout: false,
      components: false,
      silkscreen: true,
    };
    expect(parseSchematic(legacyThreeLayers)?.gcode.layers).toEqual({
      layout: false,
      silkscreen: true,
    });
  });

  it('сохраняет диаметр отверстия пина и восстанавливает 50% для старых схем', () => {
    const raw = createSchematic('Отверстие пина');
    raw.settings.pinDiameterMm = 2;
    raw.settings.pinHoleDiameterMm = 1.2;
    expect(parseSchematic(raw)?.settings.pinHoleDiameterMm).toBe(1.2);

    raw.settings.pinHoleDiameterMm = 0;
    expect(parseSchematic(raw)?.settings.pinHoleDiameterMm).toBe(0);

    const legacy = JSON.parse(JSON.stringify(raw)) as {
      settings: Record<string, unknown>;
    };
    delete legacy.settings['pinHoleDiameterMm'];
    expect(parseSchematic(legacy)?.settings.pinHoleDiameterMm).toBe(1);
  });

  it('сохраняет настройку повторения пинов и включает её для старых схем', () => {
    const raw = createSchematic('Повтор пинов');
    raw.gcode.doublePinCircles = false;
    expect(parseSchematic(raw)?.gcode.doublePinCircles).toBe(false);

    const legacy = JSON.parse(JSON.stringify(raw)) as {
      gcode: Record<string, unknown>;
    };
    delete legacy.gcode['doublePinCircles'];
    expect(parseSchematic(legacy)?.gcode.doublePinCircles).toBe(true);
  });

  it('подставляет скорость перемещения по умолчанию для старых схем', () => {
    const raw = createSchematic('Старая скорость');
    raw.gcode.travelFeedMmMin = 4500;
    expect(parseSchematic(raw)?.gcode.travelFeedMmMin).toBe(4500);

    const legacy = JSON.parse(JSON.stringify(raw)) as {
      gcode: Record<string, unknown>;
    };
    delete legacy.gcode['travelFeedMmMin'];
    expect(parseSchematic(legacy)?.gcode.travelFeedMmMin).toBe(6000);
  });

  it('сохраняет стартовый и конечный G-code и подставляет значения по умолчанию', () => {
    const raw = createSchematic('G-code');
    raw.gcode.startGcode = 'M117 START';
    raw.gcode.endGcode = 'M117 END';
    const parsed = parseSchematic(raw);
    expect(parsed?.gcode.startGcode).toBe('M117 START');
    expect(parsed?.gcode.endGcode).toBe('M117 END');

    const legacy = JSON.parse(
      JSON.stringify(createSchematic('Старый G-code')),
    ) as { gcode: Record<string, unknown> };
    delete legacy.gcode['startGcode'];
    delete legacy.gcode['endGcode'];
    const parsedLegacy = parseSchematic(legacy);
    expect(parsedLegacy?.gcode.startGcode).toContain('BambuLab A1');
    expect(parsedLegacy?.gcode.endGcode).toContain('Завершение');
  });
});
