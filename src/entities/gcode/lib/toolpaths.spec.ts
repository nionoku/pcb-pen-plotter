import { describe, expect, it } from 'vitest';

import type { Point } from '@/shared/lib/geometry';

import { fillPasses, strokePasses } from './toolpaths';
import type { ToolpathPass } from './toolpaths';

function distanceToSegment(point: Point, start: Point, end: Point): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }
  const t = Math.max(
    0,
    Math.min(
      1,
      ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared,
    ),
  );
  return Math.hypot(point.x - (start.x + dx * t), point.y - (start.y + dy * t));
}

function isCovered(
  point: Point,
  passes: readonly ToolpathPass[],
  penWidth: number,
): boolean {
  return passes.some(pass => {
    for (let index = 0; index < pass.points.length - 1; index += 1) {
      if (
        distanceToSegment(
          point,
          pass.points[index] as Point,
          pass.points[index + 1] as Point,
        ) <=
        penWidth / 2 + 1e-6
      ) {
        return true;
      }
    }
    if (pass.closed) {
      const first = pass.points[0];
      const last = pass.points[pass.points.length - 1];
      if (
        first &&
        last &&
        distanceToSegment(point, last, first) <= penWidth / 2 + 1e-6
      ) {
        return true;
      }
    }
    return false;
  });
}

function horizontalLine(): Point[] {
  return [
    { x: 0, y: 0 },
    { x: 20, y: 0 },
  ];
}

describe('strokePasses', () => {
  it('раскладывает штрих 1 мм маркером 0.75 мм на центр и смещения ±0.125', () => {
    const passes = strokePasses(horizontalLine(), 1, 0.75, false);
    expect(passes.length).toBe(2);
    const sideContour = passes[1];
    expect(sideContour?.closed).toBe(true);
    const offsets = (sideContour?.points ?? []).map(point => Math.abs(point.y));
    expect(Math.max(...offsets)).toBeCloseTo(0.125, 2);
    const coverageWidth = 0.5;
    for (const y of [-0.49, -0.25, 0, 0.25, 0.49]) {
      expect(isCovered({ x: 10, y }, passes, 0.75)).toBe(true);
    }
    for (const y of [-0.6, -0.51, 0.51, 0.6]) {
      expect(isCovered({ x: 10, y }, passes, 0.75)).toBe(false);
    }
    expect(coverageWidth).toBe(0.5);
  });

  it('штрих уже маркера рисует только центральный проход', () => {
    const passes = strokePasses(horizontalLine(), 0.5, 0.75, false);
    expect(passes.length).toBe(1);
    expect(passes[0]?.closed).toBe(false);
    expect(isCovered({ x: 10, y: 0.3 }, passes, 0.75)).toBe(true);
    expect(isCovered({ x: 10, y: 0.5 }, passes, 0.75)).toBe(false);
  });

  it('штрих 2.2 мм покрывается полностью без выхода за границы', () => {
    const passes = strokePasses(horizontalLine(), 2.2, 0.75, false);
    for (const y of [-1.09, -0.5, 0, 0.5, 1.09]) {
      expect(isCovered({ x: 10, y }, passes, 0.75)).toBe(true);
    }
    for (const y of [-1.16, 1.16]) {
      expect(isCovered({ x: 10, y }, passes, 0.75)).toBe(false);
    }
  });

  it('не создаёт проходов для пустого штриха', () => {
    expect(strokePasses([], 1, 0.75, false)).toEqual([]);
    expect(strokePasses(horizontalLine(), 0, 0.75, false)).toEqual([]);
  });

  it('для плоского торца укорачивает центральный проход и не выходит за конец', () => {
    const passes = strokePasses(horizontalLine(), 1, 0.75, false, 'butt');
    expect(passes.length).toBe(2);
    const centerline = passes[0];
    expect(centerline?.closed).toBe(false);
    expect(centerline?.points[0]?.x).toBeCloseTo(0.375, 3);
    expect(centerline?.points[centerline.points.length - 1]?.x).toBeCloseTo(
      19.625,
      3,
    );
    expect(isCovered({ x: 20, y: 0 }, passes, 0.75)).toBe(true);
    expect(isCovered({ x: 20.1, y: 0 }, passes, 0.75)).toBe(false);
    expect(isCovered({ x: -0.1, y: 0 }, passes, 0.75)).toBe(false);
  });
});

describe('fillPasses', () => {
  it('сохраняет отверстие в толстом кольце', () => {
    const outer: Point[] = [];
    const inner: Point[] = [];
    for (let index = 0; index < 64; index += 1) {
      const angle = (index / 64) * Math.PI * 2;
      outer.push({ x: Math.cos(angle) * 3, y: Math.sin(angle) * 3 });
      inner.push({ x: Math.cos(angle) * 1, y: Math.sin(angle) * 1 });
    }
    const passes = fillPasses([outer, inner], 'evenodd', 0.75);
    expect(passes.length).toBeGreaterThan(0);
    expect(isCovered({ x: 2, y: 0 }, passes, 0.75)).toBe(true);
    expect(isCovered({ x: 0.5, y: 0 }, passes, 0.75)).toBe(false);
    expect(isCovered({ x: 3.2, y: 0 }, passes, 0.75)).toBe(false);
  });

  it('заливает небольшой диск', () => {
    const disc: Point[] = [];
    for (let index = 0; index < 32; index += 1) {
      const angle = (index / 32) * Math.PI * 2;
      disc.push({ x: Math.cos(angle) * 0.25, y: Math.sin(angle) * 0.25 });
    }
    const passes = fillPasses([disc], 'nonzero', 0.75);
    expect(passes.length).toBeGreaterThan(0);
  });
});
