/**
 * @fileoverview Выравнивание трассы по горизонтали и вертикали.
 *
 * Диагональный сегмент заменяется двумя ортогональными: сначала идёт
 * составляющая по большей оси, затем по меньшей. Исходные промежуточные
 * точки и их индивидуальные фаски сохраняются. Повторное выравнивание
 * переключает порядок составляющих на зеркальный.
 */

import { EPSILON } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

import { simplifyTrace } from './trace-attachments';
import type { TraceAlignment, TraceElement } from './types';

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

function clonePoints(points: readonly Point[]): Point[] {
  return points.map(point => ({ x: point.x, y: point.y }));
}

/**
 * Превращает диагональные участки в горизонтальные и вертикальные.
 * Уже выровненная трасса возвращается без изменений.
 * При `mirrored` порядок горизонтальной и вертикальной составляющих
 * меняется на противоположный.
 */
export function alignTrace(
  trace: TraceElement,
  mirrored = false,
): TraceElement {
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
        (mirrored ? !horizontalFirst : horizontalFirst)
          ? { x: end.x, y: start.y }
          : { x: start.x, y: end.y },
      );
      originalIndices.push(null);
    }
    augmentedPoints.push({ x: end.x, y: end.y });
    originalIndices.push(index + 1);
  }

  const aligned: TraceElement = { ...source, points: augmentedPoints };
  delete aligned.alignment;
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

export type TraceAlignmentAction = 'align' | 'mirror' | null;

function mirrorOrthogonalTrace(trace: TraceElement): TraceElement {
  const source = simplifyTrace(trace);
  if (hasDiagonalTraceSegments(source.points) || source.points.length < 3) {
    return trace;
  }
  const points = clonePoints(source.points);
  let changed = false;
  for (let index = 0; index + 2 < points.length; index += 2) {
    const start = points[index];
    const corner = points[index + 1];
    const end = points[index + 2];
    if (!start || !corner || !end) {
      continue;
    }
    const horizontalFirst =
      Math.abs(start.y - corner.y) <= EPSILON &&
      Math.abs(corner.x - end.x) <= EPSILON;
    const verticalFirst =
      Math.abs(start.x - corner.x) <= EPSILON &&
      Math.abs(corner.y - end.y) <= EPSILON;
    if (!horizontalFirst && !verticalFirst) {
      continue;
    }
    if (
      Math.abs(start.x - end.x) <= EPSILON ||
      Math.abs(start.y - end.y) <= EPSILON
    ) {
      continue;
    }
    if (horizontalFirst) {
      corner.x = start.x;
      corner.y = end.y;
    } else {
      corner.x = end.x;
      corner.y = start.y;
    }
    changed = true;
  }
  return changed ? { ...source, points } : trace;
}

/** Что сделает кнопка «Выровнять» с данной трассой. */
export function getAlignmentAction(trace: TraceElement): TraceAlignmentAction {
  if (trace.alignment) {
    return 'mirror';
  }
  if (hasDiagonalTraceSegments(trace.points)) {
    return 'align';
  }
  return mirrorOrthogonalTrace(trace) === trace ? null : 'mirror';
}

export function canToggleTraceAlignment(trace: TraceElement): boolean {
  return getAlignmentAction(trace) !== null;
}

/**
 * Выравнивает диагональную трассу, а при повторном вызове переключает
 * обычный и зеркальный варианты.
 */
export function toggleTraceAlignment(trace: TraceElement): TraceElement {
  const currentAlignment = trace.alignment;
  if (currentAlignment) {
    const mirrored = !currentAlignment.mirrored;
    const source: TraceElement = {
      ...trace,
      points: clonePoints(currentAlignment.sourcePoints),
    };
    delete source.alignment;
    if (currentAlignment.sourceCornerChamfers) {
      source.cornerChamfers = [...currentAlignment.sourceCornerChamfers];
    } else {
      delete source.cornerChamfers;
    }
    const aligned = alignTrace(source, mirrored);
    if (aligned === source) {
      return trace;
    }
    const alignment: TraceAlignment = {
      sourcePoints: clonePoints(currentAlignment.sourcePoints),
      mirrored,
    };
    if (currentAlignment.sourceCornerChamfers) {
      alignment.sourceCornerChamfers = [
        ...currentAlignment.sourceCornerChamfers,
      ];
    }
    return { ...aligned, alignment };
  }

  if (!hasDiagonalTraceSegments(trace.points)) {
    return mirrorOrthogonalTrace(trace);
  }
  const aligned = alignTrace(trace);
  if (aligned === trace) {
    return trace;
  }
  const alignment: TraceAlignment = {
    sourcePoints: clonePoints(trace.points),
    mirrored: false,
  };
  if (trace.cornerChamfers) {
    alignment.sourceCornerChamfers = [...trace.cornerChamfers];
  }
  return { ...aligned, alignment };
}
