/**
 * @fileoverview Выравнивание трассы по горизонтали и вертикали.
 *
 * Диагональный сегмент заменяется двумя ортогональными: сначала идёт
 * составляющая по большей оси, затем по меньшей. Исходные промежуточные
 * точки и их индивидуальные фаски сохраняются.
 */

import { EPSILON } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

import { simplifyTrace } from './trace-attachments';
import type { TraceElement } from './types';

function isDiagonalSegment(start: Point, end: Point): boolean {
  const deltaX = Math.abs(end.x - start.x);
  const deltaY = Math.abs(end.y - start.y);
  return deltaX > EPSILON && deltaY > EPSILON;
}

export function hasDiagonalTraceSegments(points: readonly Point[]): boolean {
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    if (start && end && isDiagonalSegment(start, end)) {
      return true;
    }
  }
  return false;
}

/**
 * Превращает диагональные участки в горизонтальные и вертикальные.
 * Уже выровненная трасса возвращается без изменений.
 */
export function alignTrace(trace: TraceElement): TraceElement {
  const source = simplifyTrace(trace);
  const sourcePoints = source.points;
  if (!hasDiagonalTraceSegments(sourcePoints)) {
    return trace;
  }
  const augmentedPoints: Point[] = [];
  const originalIndices: Array<number | null> = [];
  const first = sourcePoints[0];
  if (!first) {
    return trace;
  }
  augmentedPoints.push({ x: first.x, y: first.y });
  originalIndices.push(0);

  for (let index = 0; index < sourcePoints.length - 1; index += 1) {
    const start = sourcePoints[index];
    const end = sourcePoints[index + 1];
    if (!start || !end) {
      continue;
    }
    if (isDiagonalSegment(start, end)) {
      const horizontalFirst =
        Math.abs(end.x - start.x) >= Math.abs(end.y - start.y);
      augmentedPoints.push(
        horizontalFirst ? { x: end.x, y: start.y } : { x: start.x, y: end.y },
      );
      originalIndices.push(null);
    }
    augmentedPoints.push({ x: end.x, y: end.y });
    originalIndices.push(index + 1);
  }

  const aligned: TraceElement = { ...source, points: augmentedPoints };
  if (source.cornerChamfers) {
    aligned.cornerChamfers = augmentedPoints
      .slice(1, -1)
      .map((_, interiorIndex) => {
        const originalIndex = originalIndices[interiorIndex + 1];
        if (
          originalIndex === null ||
          originalIndex === undefined ||
          originalIndex < 1 ||
          originalIndex > sourcePoints.length - 2
        ) {
          return null;
        }
        return source.cornerChamfers?.[originalIndex - 1] ?? null;
      });
  } else {
    delete aligned.cornerChamfers;
  }
  return simplifyTrace(aligned);
}
