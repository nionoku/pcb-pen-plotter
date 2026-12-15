/**
 * @fileoverview Привязка координат к сетке и характерным точкам.
 */

import { distance } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

const ALIGN_EPSILON_MM = 0.01;

export interface SnapOptions {
  gridMm: number;
  snapToGrid: boolean;
  targets?: readonly Point[];
  thresholdMm?: number;
}

export function snapToGrid(point: Point, gridMm: number): Point {
  if (!Number.isFinite(gridMm) || gridMm <= 0) {
    return { x: point.x, y: point.y };
  }
  return {
    x: Math.round(point.x / gridMm) * gridMm,
    y: Math.round(point.y / gridMm) * gridMm,
  };
}

export function nearestTarget(
  raw: Point,
  targets: readonly Point[],
  thresholdMm: number,
): Point | null {
  if (thresholdMm <= 0) {
    return null;
  }
  let best: Point | null = null;
  let bestDistance = thresholdMm;
  for (const target of targets) {
    const current = distance(raw, target);
    if (current <= bestDistance) {
      best = target;
      bestDistance = current;
    }
  }
  return best;
}

export function snapPoint(raw: Point, options: SnapOptions): Point {
  const target = nearestTarget(
    raw,
    options.targets ?? [],
    options.thresholdMm ?? 0,
  );
  if (target) {
    return { x: target.x, y: target.y };
  }
  return options.snapToGrid
    ? snapToGrid(raw, options.gridMm)
    : { x: raw.x, y: raw.y };
}

/**
 * Кандидат для следующей точки трассы: сохраняет горизонтальность или
 * вертикальность и при возможности притягивается к точке на той же оси.
 */
export function snapLineCandidate(
  last: Point,
  raw: Point,
  options: SnapOptions,
): Point {
  const horizontal = Math.abs(raw.x - last.x) >= Math.abs(raw.y - last.y);
  const threshold = options.thresholdMm ?? 0;
  const targets = options.targets ?? [];
  if (threshold > 0) {
    let best: Point | null = null;
    let bestDistance = threshold;
    for (const target of targets) {
      const aligned = horizontal
        ? Math.abs(target.y - last.y) <= ALIGN_EPSILON_MM
        : Math.abs(target.x - last.x) <= ALIGN_EPSILON_MM;
      if (!aligned) {
        continue;
      }
      const current = horizontal
        ? Math.abs(target.x - raw.x)
        : Math.abs(target.y - raw.y);
      if (current <= bestDistance) {
        best = target;
        bestDistance = current;
      }
    }
    if (best) {
      return horizontal ? { x: best.x, y: last.y } : { x: last.x, y: best.y };
    }
  }
  if (horizontal) {
    return {
      x: options.snapToGrid
        ? snapToGrid({ x: raw.x, y: raw.y }, options.gridMm).x
        : raw.x,
      y: last.y,
    };
  }
  return {
    x: last.x,
    y: options.snapToGrid
      ? snapToGrid({ x: raw.x, y: raw.y }, options.gridMm).y
      : raw.y,
  };
}
