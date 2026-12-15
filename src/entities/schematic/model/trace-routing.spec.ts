import { describe, expect, it } from 'vitest';

import { createSchematic } from './defaults';
import { validateTraceRouting } from './trace-routing';
import type {
  PinElement,
  Schematic,
  SchematicElement,
  TraceElement,
} from './types';

function pin(id: string, x: number, y: number): PinElement {
  return { kind: 'pin', id, x, y };
}

function trace(id: string, points: TraceElement['points']): TraceElement {
  return { kind: 'trace', id, points };
}

function schematicWith(elements: SchematicElement[]): Schematic {
  const schematic = createSchematic('Трассировка');
  schematic.elements = elements;
  return schematic;
}

describe('validateTraceRouting', () => {
  it('считает линию между двумя пинами корректной', () => {
    const schematic = schematicWith([
      pin('a', 0, 0),
      pin('b', 10, 0),
      trace('line', [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ]),
    ]);

    expect(validateTraceRouting(schematic)).toEqual([]);
  });

  it('считает линию между выводами компонента корректной', () => {
    const schematic = schematicWith([
      {
        kind: 'component',
        id: 'resistor',
        componentId: 'resistor-axial',
        x: 0,
        y: 0,
        rotationDeg: 0,
      },
      trace('line', [
        { x: 0.8, y: 1.2 },
        { x: 10.96, y: 1.2 },
      ]),
    ]);

    expect(validateTraceRouting(schematic)).toEqual([]);
  });

  it('разрешает ответвление от существующей линии', () => {
    const schematic = schematicWith([
      pin('a', 0, 0),
      pin('b', 10, 0),
      pin('c', 5, 10),
      trace('main', [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ]),
      trace('branch', [
        { x: 5, y: 0 },
        { x: 5, y: 10 },
      ]),
    ]);

    expect(validateTraceRouting(schematic)).toEqual([]);
  });

  it('сообщает о свободных концах линии', () => {
    const schematic = schematicWith([
      pin('a', 0, 0),
      trace('line', [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ]),
    ]);

    expect(validateTraceRouting(schematic)).toEqual([
      {
        kind: 'unconnected-endpoint',
        traceId: 'line',
        endpoint: 'end',
        point: { x: 10, y: 0 },
      },
    ]);
  });

  it('сообщает о линии, оба конца которой являются ответвлениями', () => {
    const schematic = schematicWith([
      pin('a', 0, 0),
      pin('b', 10, 0),
      pin('c', 0, 10),
      pin('d', 10, 10),
      trace('bottom', [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ]),
      trace('top', [
        { x: 0, y: 10 },
        { x: 10, y: 10 },
      ]),
      trace('bridge', [
        { x: 5, y: 0 },
        { x: 5, y: 10 },
      ]),
    ]);

    expect(validateTraceRouting(schematic)).toEqual([
      {
        kind: 'trace-without-pin',
        traceId: 'bridge',
      },
    ]);
  });

  it('сообщает о пересечении линий в их середине', () => {
    const schematic = schematicWith([
      pin('a', 0, 5),
      pin('b', 10, 5),
      pin('c', 5, 0),
      pin('d', 5, 10),
      trace('horizontal', [
        { x: 0, y: 5 },
        { x: 10, y: 5 },
      ]),
      trace('vertical', [
        { x: 5, y: 0 },
        { x: 5, y: 10 },
      ]),
    ]);

    expect(validateTraceRouting(schematic)).toEqual([
      {
        kind: 'crossing',
        traceIds: ['horizontal', 'vertical'],
        point: { x: 5, y: 5 },
      },
    ]);
  });

  it('сообщает о самопересечении линии', () => {
    const schematic = schematicWith([
      pin('a', 0, 0),
      pin('b', 10, 0),
      trace('line', [
        { x: 0, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
        { x: 10, y: 0 },
      ]),
    ]);

    expect(validateTraceRouting(schematic)).toEqual([
      {
        kind: 'self-crossing',
        traceId: 'line',
        point: { x: 5, y: 5 },
      },
    ]);
  });

  it('разрешает нескольким линиям сходиться в одном пине', () => {
    const schematic = schematicWith([
      pin('a', 0, 0),
      pin('b', 10, 0),
      pin('c', 0, 10),
      trace('horizontal', [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ]),
      trace('vertical', [
        { x: 0, y: 0 },
        { x: 0, y: 10 },
      ]),
    ]);

    expect(validateTraceRouting(schematic)).toEqual([]);
  });

  it('сообщает о наложении линий', () => {
    const schematic = schematicWith([
      pin('a', 0, 0),
      pin('b', 10, 0),
      trace('first', [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ]),
      trace('second', [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ]),
    ]);

    expect(validateTraceRouting(schematic)).toEqual([
      {
        kind: 'crossing',
        traceIds: ['first', 'second'],
        point: { x: 0, y: 0 },
      },
    ]);
  });
});
