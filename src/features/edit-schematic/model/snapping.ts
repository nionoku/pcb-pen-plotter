/**
 * @fileoverview Привязка координат к сетке и характерным точкам.
 */

import { distance } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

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
