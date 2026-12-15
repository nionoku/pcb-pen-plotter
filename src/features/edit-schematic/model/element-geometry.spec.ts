import { describe, expect, it } from 'vitest';

import { createSchematic } from '@/entities/schematic/model/defaults';
import { toggleTraceAlignment } from '@/entities/schematic/model/trace-align';
import type { Schematic, TraceElement } from '@/entities/schematic/model/types';

import {
  collectLineSnapTargets,
  collectSnapTargets,
  getElementAlignmentAnchor,
  getElementAnchor,
  getElementBounds,
  hitTestElements,
  setTraceCornerChamfer,
  translateElement,
} from './element-geometry';

function schematicWithElements(): Schematic {
  const schematic = createSchematic('Тест');
  schematic.elements = [
    {
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 10, y: 10 },
        { x: 30, y: 10 },
      ],
    },
    { kind: 'pin', id: 'pin', x: 20, y: 10 },
    {
      kind: 'text',
      id: 'text',
      x: 40,
      y: 30,
      text: 'ПЛАТА',
      sizeMm: 4,
      rotationDeg: 0,
    },
    {
      kind: 'component',
      id: 'component',
      componentId: 'resistor-axial',
      x: 5,
      y: 25,
      rotationDeg: 90,
    },
    {
      kind: 'jumper',
      id: 'jumper',
      from: { x: 40, y: 10 },
      to: { x: 50, y: 10 },
    },
    { kind: 'dot', id: 'dot', x: 25, y: 10 },
  ];
  return schematic;
}

describe('element geometry', () => {
  it('находит текст, компонент, пин и трассу по точке', () => {
    const schematic = schematicWithElements();
    expect(hitTestElements(schematic, { x: 40, y: 30 }, 0.5)).toBe('text');
    expect(hitTestElements(schematic, { x: 10.88, y: 26.2 }, 0.5)).toBe(
      'component',
    );
    expect(hitTestElements(schematic, { x: 20, y: 10 }, 0.5)).toBe('pin');
    expect(hitTestElements(schematic, { x: 10, y: 10 }, 0.5)).toBe('trace');
    expect(hitTestElements(schematic, { x: 0, y: 0 }, 0.5)).toBeNull();
  });

  it('учитывает допуск попадания', () => {
    const schematic = schematicWithElements();
    expect(hitTestElements(schematic, { x: 20, y: 11.5 }, 0.1)).toBeNull();
    expect(hitTestElements(schematic, { x: 20, y: 11.5 }, 1)).toBe('pin');
  });

  it('переносит исходную ломаную состояния выравнивания', () => {
    const aligned = toggleTraceAlignment({
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 5 },
      ],
    });
    const moved = translateElement(aligned, 5, 7);
    expect(moved.kind).toBe('trace');
    if (moved.kind !== 'trace') {
      return;
    }
    expect(moved.points[0]).toEqual({ x: 5, y: 7 });
    expect(moved.alignment?.sourcePoints).toEqual([
      { x: 5, y: 7 },
      { x: 15, y: 12 },
    ]);
    const mirrored = toggleTraceAlignment(moved);
    expect(mirrored.points).toEqual([
      { x: 5, y: 7 },
      { x: 5, y: 12 },
      { x: 15, y: 12 },
    ]);
  });

  it('учитывает индивидуальную ширину линии', () => {
    const schematic = createSchematic('Толстая линия');
    schematic.settings.traceWidthMm = 1;
    const trace: TraceElement = {
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 10, y: 10 },
        { x: 30, y: 10 },
      ],
      widthMm: 2,
    };
    schematic.elements = [trace];
    expect(getElementBounds(trace, schematic)).toEqual({
      minX: 9,
      minY: 9,
      maxX: 31,
      maxY: 11,
    });
    expect(hitTestElements(schematic, { x: 10, y: 10.9 }, 0)).toBe('trace');
    expect(hitTestElements(schematic, { x: 10, y: 11.1 }, 0)).toBeNull();
  });

  it('находит точку и строит её границы', () => {
    const schematic = schematicWithElements();
    expect(hitTestElements(schematic, { x: 25, y: 10 }, 0.5)).toBe('dot');
    const dot = schematic.elements.find(element => element.kind === 'dot');
    expect(dot).toBeDefined();
    if (!dot) {
      return;
    }
    expect(getElementBounds(dot, schematic)).toEqual({
      minX: 24.5,
      minY: 9.5,
      maxX: 25.5,
      maxY: 10.5,
    });
    expect(getElementAnchor(dot)).toEqual({ x: 25, y: 10 });
  });

  it('строит границы пина и якорь элемента', () => {
    const schematic = schematicWithElements();
    const pin = schematic.elements.find(element => element.kind === 'pin');
    expect(pin).toBeDefined();
    if (!pin) {
      return;
    }
    expect(getElementBounds(pin, schematic)).toEqual({
      minX: 19.2,
      minY: 9.2,
      maxX: 20.8,
      maxY: 10.8,
    });
    expect(getElementAnchor(pin)).toEqual({ x: 20, y: 10 });
  });

  it('сдвигает элемент целиком', () => {
    const schematic = schematicWithElements();
    const jumper = schematic.elements.find(
      element => element.kind === 'jumper',
    );
    expect(jumper).toBeDefined();
    if (!jumper) {
      return;
    }
    const moved = translateElement(jumper, 5, -5);
    expect(moved.kind).toBe('jumper');
    if (moved.kind === 'jumper') {
      expect(moved.from).toEqual({ x: 45, y: 5 });
      expect(moved.to).toEqual({ x: 55, y: 5 });
      expect(getElementAnchor(moved)).toEqual({ x: 45, y: 5 });
    }
  });

  it('собирает цели привязки из концов трасс и перемычек', () => {
    const targets = collectSnapTargets(schematicWithElements());
    expect(targets).toEqual([
      { x: 10, y: 10 },
      { x: 30, y: 10 },
      { x: 40, y: 10 },
      { x: 50, y: 10 },
    ]);
  });

  it('добавляет к целям линии центры пинов и выводов компонентов', () => {
    const targets = collectLineSnapTargets(schematicWithElements());
    expect(targets).toEqual([
      { x: 10, y: 10 },
      { x: 30, y: 10 },
      { x: 40, y: 10 },
      { x: 50, y: 10 },
      { x: 20, y: 10 },
      { x: 10.88, y: 21.12 },
      { x: 10.88, y: 31.28 },
      { x: 25, y: 10 },
    ]);
  });

  it('задаёт индивидуальную фаску угла, не меняя исходную трассу', () => {
    const trace: TraceElement = {
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 20, y: 10 },
      ],
      cornerChamfers: [1, null],
    };
    const updated = setTraceCornerChamfer(trace, 2, 2.5);
    expect(updated.cornerChamfers).toEqual([1, 2.5]);
    expect(trace.cornerChamfers).toEqual([1, null]);
  });

  it('выравнивает компонент по первому выводу', () => {
    const schematic = schematicWithElements();
    const component = schematic.elements.find(
      element => element.kind === 'component',
    );
    expect(component).toBeDefined();
    if (!component) {
      return;
    }
    expect(getElementAlignmentAnchor(component)).toEqual({
      x: 10.88,
      y: 21.12,
    });
  });
});
