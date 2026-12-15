import { describe, expect, it } from 'vitest';

import type { Point } from '@/shared/lib/geometry';

import { alignTrace } from './trace-align';
import {
  detachTraceAttachments,
  resolveAttachedTraces,
  simplifyTrace,
} from './trace-attachments';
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

function traceFrom(elements: SchematicElement[], id = 'trace'): TraceElement {
  const found = elements.find(
    element => element.kind === 'trace' && element.id === id,
  );
  if (!found || found.kind !== 'trace') {
    throw new Error('Трасса не найдена.');
  }
  return found;
}

function expectOrthogonal(points: readonly Point[]): void {
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    if (!previous || !current) {
      continue;
    }
    expect(
      previous.x === current.x || previous.y === current.y,
      `сегмент ${index - 1} не горизонтальный и не вертикальный`,
    ).toBe(true);
  }
}

describe('simplifyTrace', () => {
  it('удаляет дубли и лишние коллинеарные вершины, сохраняя фаски', () => {
    const simplified = simplifyTrace(
      makeTrace(
        [
          { x: 0, y: 0 },
          { x: 5, y: 0 },
          { x: 10, y: 0 },
          { x: 10, y: 10 },
        ],
        { cornerChamfers: [0.5, 1.5] },
      ),
    );
    expect(simplified.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]);
    expect(simplified.cornerChamfers).toEqual([1.5]);
    expectOrthogonal(simplified.points);
  });

  it('удаляет подряд идущие одинаковые точки', () => {
    const simplified = simplifyTrace(
      makeTrace([
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ]),
    );
    expect(simplified.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ]);
  });
});

describe('resolveAttachedTraces', () => {
  it('дотягивает прямой конец к центру пина с сохранением H/V', () => {
    const trace = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      { endAttachment: { kind: 'pin', elementId: 'p' } },
    );
    const pin = makePin('p', 10, 5);
    const resolved = resolveAttachedTraces([trace, pin]);
    const updated = traceFrom(resolved);
    expect(updated.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
    ]);
    expect(updated.endAttachment).toEqual({
      kind: 'pin',
      elementId: 'p',
    });
    expectOrthogonal(updated.points);
    expect(updated.points[updated.points.length - 1]).toEqual({
      x: 10,
      y: 5,
    });
  });

  it('поворачивает короткую линию, если концы стали вертикальными', () => {
    const trace = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      { endAttachment: { kind: 'pin', elementId: 'p' } },
    );
    const resolved = resolveAttachedTraces([trace, makePin('p', 0, 5)]);
    const updated = traceFrom(resolved);
    expect(updated.points).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 5 },
    ]);
    expectOrthogonal(updated.points);
  });

  it('перестраивает угол L-образной трассы при сдвиге пина', () => {
    const trace = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
      { endAttachment: { kind: 'pin', elementId: 'p' } },
    );
    const resolved = resolveAttachedTraces([trace, makePin('p', 15, 20)]);
    const updated = traceFrom(resolved);
    expect(updated.points).toEqual([
      { x: 0, y: 0 },
      { x: 15, y: 0 },
      { x: 15, y: 20 },
    ]);
    expectOrthogonal(updated.points);
  });

  it('корректно двигает оба конца одновременно (H-V-H)', () => {
    const trace = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 20, y: 10 },
      ],
      {
        startAttachment: { kind: 'pin', elementId: 'start' },
        endAttachment: { kind: 'pin', elementId: 'end' },
      },
    );
    const resolved = resolveAttachedTraces([
      trace,
      makePin('start', 0, 10),
      makePin('end', 20, 15),
    ]);
    const updated = traceFrom(resolved);
    expect(updated.points).toEqual([
      { x: 0, y: 10 },
      { x: 10, y: 10 },
      { x: 10, y: 15 },
      { x: 20, y: 15 },
    ]);
    expectOrthogonal(updated.points);
  });

  it('двигает один конец линии, когда привязаны оба', () => {
    const trace = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      {
        startAttachment: { kind: 'pin', elementId: 'start' },
        endAttachment: { kind: 'pin', elementId: 'end' },
      },
    );
    const resolved = resolveAttachedTraces([
      trace,
      makePin('start', 0, 0),
      makePin('end', 10, 5),
    ]);
    expect(traceFrom(resolved).points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
    ]);
  });

  it('перестраивает L-образную линию с двумя привязанными концами', () => {
    const trace = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
      {
        startAttachment: { kind: 'pin', elementId: 'start' },
        endAttachment: { kind: 'pin', elementId: 'end' },
      },
    );
    const resolved = resolveAttachedTraces([
      trace,
      makePin('start', 0, 5),
      makePin('end', 20, 15),
    ]);
    expect(traceFrom(resolved).points).toEqual([
      { x: 0, y: 5 },
      { x: 20, y: 5 },
      { x: 20, y: 15 },
    ]);
  });

  it('тянет концы произвольной линии за пинами без выравнивания', () => {
    const trace = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 10, y: 5 },
      ],
      {
        startAttachment: { kind: 'pin', elementId: 'start' },
        endAttachment: { kind: 'pin', elementId: 'end' },
      },
    );
    const resolved = resolveAttachedTraces([
      trace,
      makePin('start', 0, 0),
      makePin('end', 20, 7),
    ]);
    expect(traceFrom(resolved).points).toEqual([
      { x: 0, y: 0 },
      { x: 20, y: 7 },
    ]);
  });

  it('сохраняет H/V выровненной линии при перемещении пина', () => {
    const diagonal = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 10, y: 2 },
      ],
      {
        startAttachment: { kind: 'pin', elementId: 'start' },
        endAttachment: { kind: 'pin', elementId: 'end' },
      },
    );
    const aligned = alignTrace(diagonal);
    expect(aligned.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 2 },
    ]);
    const resolved = resolveAttachedTraces([
      aligned,
      makePin('start', 0, 0),
      makePin('end', 12, 6),
    ]);
    expect(traceFrom(resolved).points).toEqual([
      { x: 0, y: 0 },
      { x: 12, y: 0 },
      { x: 12, y: 6 },
    ]);
  });

  it('следует за выводом компонента', () => {
    const component: ComponentElement = {
      kind: 'component',
      id: 'component',
      componentId: 'resistor-axial',
      x: 19.2,
      y: 8.8,
      rotationDeg: 0,
    };
    const trace = makeTrace(
      [
        { x: 0, y: 10 },
        { x: 20, y: 10 },
      ],
      {
        endAttachment: {
          kind: 'component-pin',
          componentId: 'component',
          pinId: '1',
        },
      },
    );
    const moved = { ...component, x: component.x + 2, y: component.y + 1 };
    const resolved = resolveAttachedTraces([trace, moved]);
    const updated = traceFrom(resolved);
    expect(updated.points[updated.points.length - 1]).toEqual({
      x: 22,
      y: 11,
    });
    expectOrthogonal(updated.points);
  });

  it('удаляет привязку к исчезнувшему пину', () => {
    const trace = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      { startAttachment: { kind: 'pin', elementId: 'missing' } },
    );
    const updated = traceFrom(resolveAttachedTraces([trace]));
    expect(updated.startAttachment).toBeUndefined();
    expect(updated.points).toEqual(trace.points);
  });

  it('отвязывает концы без изменения геометрии', () => {
    const trace = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      {
        startAttachment: { kind: 'pin', elementId: 'a' },
        endAttachment: { kind: 'pin', elementId: 'b' },
      },
    );
    const detached = detachTraceAttachments(trace);
    expect(detached.startAttachment).toBeUndefined();
    expect(detached.endAttachment).toBeUndefined();
    expect(detached.points).toEqual(trace.points);
  });
});
