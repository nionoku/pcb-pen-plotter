import { describe, expect, it } from 'vitest';

import type { Point } from '@/shared/lib/geometry';

import {
  alignTrace,
  canToggleTraceAlignment,
  hasDiagonalTraceSegments,
  toggleTraceAlignment,
} from './trace-align';
import type { TraceElement } from './types';

function makeTrace(
  points: Point[],
  patch: Partial<TraceElement> = {},
): TraceElement {
  return { kind: 'trace', id: 'trace', points, ...patch };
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

describe('alignTrace', () => {
  it('раскладывает преимущественно горизонтальный отрезок на H и V', () => {
    const aligned = alignTrace(
      makeTrace([
        { x: 0, y: 0 },
        { x: 10, y: 2 },
      ]),
    );
    expect(aligned.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 2 },
    ]);
    expectOrthogonal(aligned.points);
    expect(hasDiagonalTraceSegments(aligned.points)).toBe(false);
  });

  it('раскладывает преимущественно вертикальный отрезок на V и H', () => {
    const aligned = alignTrace(
      makeTrace([
        { x: 0, y: 0 },
        { x: 2, y: 10 },
      ]),
    );
    expect(aligned.points).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 10 },
      { x: 2, y: 10 },
    ]);
    expectOrthogonal(aligned.points);
  });

  it('для равных смещений выбирает сначала горизонталь', () => {
    const aligned = alignTrace(
      makeTrace([
        { x: 0, y: 0 },
        { x: 10, y: 10 },
      ]),
    );
    expect(aligned.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]);
  });

  it('не меняет уже выровненную линию', () => {
    const trace = makeTrace([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]);
    expect(alignTrace(trace)).toBe(trace);
  });

  it('сохраняет идентификатор и привязки концов', () => {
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
    const aligned = alignTrace(trace);
    expect(aligned.id).toBe('trace');
    expect(aligned.startAttachment).toEqual(trace.startAttachment);
    expect(aligned.endAttachment).toEqual(trace.endAttachment);
    expectOrthogonal(aligned.points);
  });

  it('сохраняет индивидуальные фаски исходных углов', () => {
    const aligned = alignTrace(
      makeTrace(
        [
          { x: 0, y: 0 },
          { x: 10, y: 5 },
          { x: 20, y: 0 },
        ],
        { cornerChamfers: [1.2] },
      ),
    );
    expect(aligned.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
      { x: 20, y: 5 },
      { x: 20, y: 0 },
    ]);
    expect(aligned.cornerChamfers).toEqual([null, 1.2, null]);
    expectOrthogonal(aligned.points);
  });

  it('повторное выравнивание ничего не меняет', () => {
    const aligned = alignTrace(
      makeTrace([
        { x: 0, y: 0 },
        { x: 10, y: 2 },
      ]),
    );
    expect(alignTrace(aligned)).toBe(aligned);
  });

  it('зеркальное выравнивание меняет порядок H/V', () => {
    const aligned = alignTrace(
      makeTrace([
        { x: 0, y: 0 },
        { x: 10, y: 2 },
      ]),
      true,
    );
    expect(aligned.points).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 2 },
      { x: 10, y: 2 },
    ]);
    expectOrthogonal(aligned.points);
  });

  it('зеркальное выравнивание равных смещений выбирает сначала вертикаль', () => {
    const aligned = alignTrace(
      makeTrace([
        { x: 0, y: 0 },
        { x: 10, y: 10 },
      ]),
      true,
    );
    expect(aligned.points).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 10 },
      { x: 10, y: 10 },
    ]);
  });
});

describe('toggleTraceAlignment', () => {
  it('переключает обычный и зеркальный варианты при повторных вызовах', () => {
    const source = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 10, y: 2 },
      ],
      {
        widthMm: 2,
        startAttachment: { kind: 'pin', elementId: 'start' },
        endAttachment: { kind: 'pin', elementId: 'end' },
      },
    );
    const first = toggleTraceAlignment(source);
    expect(first.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 2 },
    ]);
    expect(first.alignment).toEqual({
      sourcePoints: source.points,
      mirrored: false,
    });
    expect(first.widthMm).toBe(2);
    expect(first.startAttachment).toEqual(source.startAttachment);
    expect(first.endAttachment).toEqual(source.endAttachment);

    const second = toggleTraceAlignment(first);
    expect(second.points).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 2 },
      { x: 10, y: 2 },
    ]);
    expect(second.alignment?.mirrored).toBe(true);

    const third = toggleTraceAlignment(second);
    expect(third.points).toEqual(first.points);
    expect(third.alignment?.mirrored).toBe(false);
    expect(canToggleTraceAlignment(third)).toBe(true);
  });

  it('сохраняет фаски исходных углов при обоих вариантах', () => {
    const source = makeTrace(
      [
        { x: 0, y: 0 },
        { x: 10, y: 5 },
        { x: 20, y: 0 },
      ],
      { cornerChamfers: [1.2] },
    );
    const first = toggleTraceAlignment(source);
    const second = toggleTraceAlignment(first);
    expect(first.cornerChamfers).toEqual([null, 1.2, null]);
    expect(second.cornerChamfers).toEqual([null, 1.2, null]);
    expect(second.points).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 5 },
      { x: 10, y: 5 },
      { x: 10, y: 0 },
      { x: 20, y: 0 },
    ]);
  });

  it('зеркалит уже выровненную ортогональную трассу без метаданных', () => {
    const trace = makeTrace([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]);
    const mirrored = toggleTraceAlignment(trace);
    expect(mirrored.points).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 10 },
      { x: 10, y: 10 },
    ]);
    expect(canToggleTraceAlignment(trace)).toBe(true);
    expect(toggleTraceAlignment(mirrored).points).toEqual(trace.points);
  });

  it('не меняет прямую ортогональную линию без изгибов', () => {
    const trace = makeTrace([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ]);
    expect(toggleTraceAlignment(trace)).toBe(trace);
    expect(canToggleTraceAlignment(trace)).toBe(false);
  });
});

describe('hasDiagonalTraceSegments', () => {
  it('находит диагональный сегмент и игнорирует ортогональные', () => {
    expect(
      hasDiagonalTraceSegments([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ]),
    ).toBe(false);
    expect(
      hasDiagonalTraceSegments([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 15, y: 2 },
      ]),
    ).toBe(true);
  });
});
