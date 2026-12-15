import { describe, expect, it } from 'vitest';

import type { Point } from '@/shared/lib/geometry';

import {
  collectPinTargets,
  connectSchematicTraces,
  connectTargetsToTraces,
  connectTraceToTargets,
  findNearestVisibleTracePoint,
} from './trace-connections';
import type { PinTarget } from './trace-connections';
import type {
  ComponentElement,
  PinElement,
  SchematicElement,
  TraceElement,
} from './types';

function makeTrace(
  points: Point[],
  patch: Partial<TraceElement> = {},
): TraceElement {
  return { kind: 'trace', id: 'trace', points, ...patch };
}

function makePin(id: string, x: number, y: number): PinElement {
  return { kind: 'pin', id, x, y };
}

function targetForPin(pin: PinElement): PinTarget {
  return {
    attachment: { kind: 'pin', elementId: pin.id },
    point: { x: pin.x, y: pin.y },
  };
}

describe('collectPinTargets', () => {
  it('собирает пины и выводы компонентов', () => {
    const component: ComponentElement = {
      kind: 'component',
      id: 'component',
      componentId: 'resistor-axial',
      x: 19.2,
      y: 8.8,
      rotationDeg: 0,
    };
    const targets = collectPinTargets([makePin('p', 5, 5), component]);
    expect(targets).toHaveLength(3);
    expect(targets[0]?.attachment).toEqual({ kind: 'pin', elementId: 'p' });
    expect(targets[1]?.point).toEqual({ x: 20, y: 10 });
    expect(targets[1]?.attachment).toEqual({
      kind: 'component-pin',
      componentId: 'component',
      pinId: '1',
    });
  });
});

describe('connectTraceToTargets', () => {
  it('сохраняет цвет и группу линии при делении пином', () => {
    const trace = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 20, y: 0 },
      ],
      { color: 'red', groupId: 'group' },
    );
    const pin = makePin('p', 10, 0);
    const pieces = connectTraceToTargets(trace, [targetForPin(pin)], 0);
    expect(pieces).toHaveLength(2);
    expect(pieces.every(piece => piece.color === 'red')).toBe(true);
    expect(pieces.every(piece => piece.groupId === 'group')).toBe(true);
  });

  it('делит линию на две части пином посередине', () => {
    const trace = makeTrace([
      { x: 0, y: 0 },
      { x: 20, y: 0 },
    ]);
    const pin = makePin('p', 10, 0);
    const pieces = connectTraceToTargets(trace, [targetForPin(pin)], 0);
    expect(pieces).toHaveLength(2);
    expect(pieces[0]?.id).toBe('trace');
    expect(pieces[0]?.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ]);
    expect(pieces[0]?.endAttachment).toEqual({
      kind: 'pin',
      elementId: 'p',
    });
    expect(pieces[1]?.points).toEqual([
      { x: 10, y: 0 },
      { x: 20, y: 0 },
    ]);
    expect(pieces[1]?.startAttachment).toEqual({
      kind: 'pin',
      elementId: 'p',
    });
    expect(pieces[1]?.id).not.toBe('trace');
  });

  it('делит диагональную линию пином на её середине', () => {
    const trace = makeTrace([
      { x: 0, y: 0 },
      { x: 20, y: 10 },
    ]);
    const pin = makePin('p', 10, 5);
    const pieces = connectTraceToTargets(trace, [targetForPin(pin)], 0);
    expect(pieces).toHaveLength(2);
    expect(pieces[0]?.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 5 },
    ]);
    expect(pieces[1]?.points).toEqual([
      { x: 10, y: 5 },
      { x: 20, y: 10 },
    ]);
  });

  it('привязывает конец линии к пину', () => {
    const trace = makeTrace([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ]);
    const pin = makePin('p', 10, 0);
    const pieces = connectTraceToTargets(trace, [targetForPin(pin)], 0);
    expect(pieces).toHaveLength(1);
    expect(pieces[0]?.endAttachment).toEqual({
      kind: 'pin',
      elementId: 'p',
    });
  });

  it('не делит линию по срезанному углу с фаской', () => {
    const trace = makeTrace([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]);
    const pin = makePin('corner', 10, 0);
    const pieces = connectTraceToTargets(trace, [targetForPin(pin)], 1);
    expect(pieces).toHaveLength(1);
    expect(pieces[0]?.id).toBe('trace');
    expect(pieces[0]?.endAttachment).toBeUndefined();
  });

  it('делит линию по прямому участку рядом с фаской', () => {
    const trace = makeTrace([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]);
    const pin = makePin('p', 5, 0);
    const pieces = connectTraceToTargets(trace, [targetForPin(pin)], 1);
    expect(pieces).toHaveLength(2);
    expect(pieces[0]?.endAttachment).toEqual({
      kind: 'pin',
      elementId: 'p',
    });
  });

  it('сохраняет индивидуальные фаски при делении', () => {
    const trace = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
      { cornerChamfers: [2] },
    );
    const pin = makePin('p', 5, 0);
    const pieces = connectTraceToTargets(trace, [targetForPin(pin)], 0);
    expect(pieces).toHaveLength(2);
    expect(pieces[1]?.cornerChamfers).toEqual([2]);
  });

  it('не меняет трассу без подходящих целей', () => {
    const trace = makeTrace([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ]);
    const pieces = connectTraceToTargets(
      trace,
      [targetForPin(makePin('p', 50, 50))],
      0,
    );
    expect(pieces).toEqual([trace]);
  });
});

describe('connectTargetsToTraces', () => {
  it('разрывает нужную трассу и не трогает остальные', () => {
    const trace = makeTrace([
      { x: 0, y: 0 },
      { x: 20, y: 0 },
    ]);
    const other: SchematicElement = {
      kind: 'trace',
      id: 'other',
      points: [
        { x: 0, y: 10 },
        { x: 20, y: 10 },
      ],
    };
    const pin = makePin('p', 10, 0);
    const result = connectTargetsToTraces(
      [targetForPin(pin)],
      [trace, other],
      0,
    );
    expect(result).toHaveLength(3);
    expect(result.filter(element => element.kind === 'trace')).toHaveLength(3);
    expect(result[2]).toEqual(other);
  });

  it('привязывает конец к пину у существующей линии', () => {
    const trace = makeTrace([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ]);
    const pin = makePin('p', 10, 0);
    const result = connectTargetsToTraces([targetForPin(pin)], [trace, pin], 0);
    const updated = result.find(
      (element): element is TraceElement =>
        element.kind === 'trace' && element.id === 'trace',
    );
    expect(updated?.endAttachment).toEqual({
      kind: 'pin',
      elementId: 'p',
    });
  });
});

describe('connectSchematicTraces', () => {
  it('повторная миграция не меняет уже подключённые элементы', () => {
    const elements: SchematicElement[] = [
      {
        kind: 'trace',
        id: 'trace',
        points: [
          { x: 0, y: 0 },
          { x: 20, y: 0 },
        ],
      },
      makePin('p', 10, 0),
    ];
    const migrated = connectSchematicTraces(elements, 0);
    expect(migrated).not.toBe(elements);
    const again = connectSchematicTraces(migrated, 0);
    expect(again).toBe(migrated);
  });
});

describe('findNearestVisibleTracePoint', () => {
  it('притягивает к прямому участку линии', () => {
    const trace: SchematicElement = {
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 0 },
        { x: 20, y: 0 },
      ],
    };
    const point = findNearestVisibleTracePoint([trace], 0, { x: 5, y: 0.2 }, 1);
    expect(point?.x).toBeCloseTo(5);
    expect(point?.y).toBeCloseTo(0);
  });

  it('не притягивает к срезанному фаской углу', () => {
    const trace: SchematicElement = {
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
    };
    const point = findNearestVisibleTracePoint(
      [trace],
      1,
      { x: 9.9, y: 0.1 },
      0.5,
    );
    expect(point).toBeNull();
  });

  it('притягивает к прямому участку рядом с фаской', () => {
    const trace: SchematicElement = {
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
    };
    const point = findNearestVisibleTracePoint([trace], 1, { x: 5, y: 0.2 }, 1);
    expect(point?.x).toBeCloseTo(5);
    expect(point?.y).toBeCloseTo(0);
  });
});
