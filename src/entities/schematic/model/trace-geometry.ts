/**
 * @fileoverview Геометрия трасс: фаски и обрезка вокруг отверстий площадок.
 */

import {
  EPSILON,
  distance,
  projectPointOnSegment,
  roundNumber,
  samePoint,
} from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

export interface ClipCircle {
  x: number;
  y: number;
  radius: number;
}

export interface TraceCornerHandle {
  /** Индекс внутренней вершины в массиве точек трассы. */
  cornerIndex: number;
  /** Текущее положение маркера — середина срезанной кромки. */
  point: Point;
  /** Текущая эффективная фаска, мм. */
  chamferMm: number;
  /** Максимально допустимая фаска для этого угла, мм. */
  maxChamferMm: number;
}

interface CornerCut {
  previous: Point;
  current: Point;
  next: Point;
  previousLength: number;
  nextLength: number;
  maxChamferMm: number;
  cut: number;
}

function resolveCornerCut(
  points: readonly Point[],
  cornerIndex: number,
  chamferMm: number,
  cornerChamfers?: readonly (number | null)[],
): CornerCut | null {
  const previous = points[cornerIndex - 1];
  const current = points[cornerIndex];
  const next = points[cornerIndex + 1];
  if (!previous || !current || !next) {
    return null;
  }
  const previousLength = distance(previous, current);
  const nextLength = distance(current, next);
  if (previousLength <= EPSILON || nextLength <= EPSILON) {
    return null;
  }
  const override = cornerChamfers?.[cornerIndex - 1];
  const requested =
    override === null || override === undefined ? chamferMm : override;
  const safeRequested =
    Number.isFinite(requested) && requested > 0 ? requested : 0;
  const maxChamferMm = Math.min(previousLength, nextLength) * 0.45;
  return {
    previous,
    current,
    next,
    previousLength,
    nextLength,
    maxChamferMm,
    cut: Math.min(safeRequested, maxChamferMm),
  };
}

export function normalizeTracePoints(points: readonly Point[]): Point[] {
  const result: Point[] = [];
  for (const point of points) {
    const previous = result[result.length - 1];
    if (!previous || !samePoint(previous, point)) {
      result.push({ x: point.x, y: point.y });
    }
  }
  return result;
}

export function chamferPolyline(
  points: readonly Point[],
  chamferMm: number,
  cornerChamfers?: readonly (number | null)[],
): Point[] {
  const source = normalizeTracePoints(points);
  if (source.length < 3) {
    return source;
  }
  const result: Point[] = [{ ...(source[0] as Point) }];
  for (let index = 1; index < source.length - 1; index += 1) {
    const corner = resolveCornerCut(source, index, chamferMm, cornerChamfers);
    if (!corner) {
      const current = source[index];
      if (current) {
        result.push({ ...current });
      }
      continue;
    }
    const { previous, current, next, previousLength, nextLength, cut } = corner;
    if (cut <= EPSILON) {
      result.push({ ...current });
      continue;
    }
    result.push({
      x: roundNumber(
        current.x + ((previous.x - current.x) * cut) / previousLength,
      ),
      y: roundNumber(
        current.y + ((previous.y - current.y) * cut) / previousLength,
      ),
    });
    result.push({
      x: roundNumber(current.x + ((next.x - current.x) * cut) / nextLength),
      y: roundNumber(current.y + ((next.y - current.y) * cut) / nextLength),
    });
  }
  result.push({ ...(source[source.length - 1] as Point) });
  return normalizeTracePoints(result);
}

/**
 * Эффективные срезы углов после ограничения длинами соседних сегментов.
 * Массив индексируется номерами вершин; у концов и у прямых углов без
 * фаски значение равно нулю.
 */
export function getTraceCornerCuts(
  points: readonly Point[],
  chamferMm: number,
  cornerChamfers?: readonly (number | null)[],
): number[] {
  const cuts = new Array<number>(points.length).fill(0);
  for (let index = 1; index < points.length - 1; index += 1) {
    const corner = resolveCornerCut(points, index, chamferMm, cornerChamfers);
    if (corner) {
      cuts[index] = corner.cut;
    }
  }
  return cuts;
}

export function getTraceCornerHandles(
  points: readonly Point[],
  chamferMm: number,
  cornerChamfers?: readonly (number | null)[],
): TraceCornerHandle[] {
  const handles: TraceCornerHandle[] = [];
  for (let index = 1; index < points.length - 1; index += 1) {
    const corner = resolveCornerCut(points, index, chamferMm, cornerChamfers);
    if (!corner) {
      continue;
    }
    const unitPreviousX =
      (corner.previous.x - corner.current.x) / corner.previousLength;
    const unitPreviousY =
      (corner.previous.y - corner.current.y) / corner.previousLength;
    const unitNextX = (corner.next.x - corner.current.x) / corner.nextLength;
    const unitNextY = (corner.next.y - corner.current.y) / corner.nextLength;
    const offsetX = (unitPreviousX + unitNextX) / 2;
    const offsetY = (unitPreviousY + unitNextY) / 2;
    if (Math.hypot(offsetX, offsetY) <= EPSILON) {
      continue;
    }
    handles.push({
      cornerIndex: index,
      point:
        corner.cut > EPSILON
          ? {
              x: roundNumber(corner.current.x + offsetX * corner.cut),
              y: roundNumber(corner.current.y + offsetY * corner.cut),
            }
          : { ...corner.current },
      chamferMm: corner.cut,
      maxChamferMm: corner.maxChamferMm,
    });
  }
  return handles;
}

/**
 * Размер фаски, соответствующий положению указателя при перетаскивании
 * маркера угла. Указатель проецируется на биссектрису угла.
 */
export function chamferFromPointer(
  points: readonly Point[],
  cornerIndex: number,
  pointer: Point,
): number | null {
  const corner = resolveCornerCut(points, cornerIndex, 0);
  if (!corner) {
    return null;
  }
  const unitPreviousX =
    (corner.previous.x - corner.current.x) / corner.previousLength;
  const unitPreviousY =
    (corner.previous.y - corner.current.y) / corner.previousLength;
  const unitNextX = (corner.next.x - corner.current.x) / corner.nextLength;
  const unitNextY = (corner.next.y - corner.current.y) / corner.nextLength;
  const offsetX = (unitPreviousX + unitNextX) / 2;
  const offsetY = (unitPreviousY + unitNextY) / 2;
  const denominator = offsetX * offsetX + offsetY * offsetY;
  if (denominator <= EPSILON) {
    return null;
  }
  const raw =
    ((pointer.x - corner.current.x) * offsetX +
      (pointer.y - corner.current.y) * offsetY) /
    denominator;
  return roundNumber(Math.min(corner.maxChamferMm, Math.max(0, raw)));
}

export function isFreeTracePoint(
  point: Point,
  clipCircles: readonly ClipCircle[],
): boolean {
  return clipCircles.every(
    circle =>
      Math.hypot(point.x - circle.x, point.y - circle.y) >
      circle.radius + EPSILON,
  );
}

interface Interval {
  start: number;
  end: number;
}

function outsideIntervals(
  start: Point,
  end: Point,
  circles: readonly ClipCircle[],
): Interval[] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const inside: Interval[] = [];
  for (const circle of circles) {
    if (!Number.isFinite(circle.radius) || circle.radius <= 0) {
      continue;
    }
    const fx = start.x - circle.x;
    const fy = start.y - circle.y;
    const a = dx * dx + dy * dy;
    if (a <= EPSILON) {
      continue;
    }
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - circle.radius * circle.radius;
    const discriminant = b * b - 4 * a * c;
    if (discriminant < 0) {
      if (c < 0) {
        inside.push({ start: 0, end: 1 });
      }
      continue;
    }
    if (discriminant === 0) {
      continue;
    }
    const sqrt = Math.sqrt(discriminant);
    const t1 = (-b - sqrt) / (2 * a);
    const t2 = (-b + sqrt) / (2 * a);
    const clippedStart = Math.max(0, t1);
    const clippedEnd = Math.min(1, t2);
    if (clippedEnd - clippedStart > EPSILON) {
      inside.push({ start: clippedStart, end: clippedEnd });
    }
  }

  if (inside.length === 0) {
    return [{ start: 0, end: 1 }];
  }
  inside.sort((first, second) => first.start - second.start);
  const merged: Interval[] = [];
  for (const interval of inside) {
    const last = merged[merged.length - 1];
    if (last && interval.start <= last.end + EPSILON) {
      last.end = Math.max(last.end, interval.end);
    } else {
      merged.push({ ...interval });
    }
  }

  const outside: Interval[] = [];
  let cursor = 0;
  for (const interval of merged) {
    if (interval.start - cursor > EPSILON) {
      outside.push({ start: cursor, end: interval.start });
    }
    cursor = Math.max(cursor, interval.end);
  }
  if (cursor < 1 - EPSILON) {
    outside.push({ start: cursor, end: 1 });
  }
  return outside;
}

function pointAt(start: Point, end: Point, t: number): Point {
  return {
    x: start.x + (end.x - start.x) * t,
    y: start.y + (end.y - start.y) * t,
  };
}

/**
 * Вырезает из ломаной части, попавшие внутрь окружностей. Возвращает
 * непрерывные фрагменты; несмежные куски не склеиваются.
 */
export function clipPolylineByCircles(
  points: readonly Point[],
  circles: readonly ClipCircle[],
): Point[][] {
  const source = normalizeTracePoints(points);
  if (source.length < 2) {
    return [];
  }
  if (circles.length === 0) {
    return [source];
  }

  const result: Point[][] = [];
  let current: Point[] | null = null;

  for (let index = 0; index < source.length - 1; index += 1) {
    const start = source[index];
    const end = source[index + 1];
    if (!start || !end) {
      continue;
    }
    const intervals = outsideIntervals(start, end, circles);
    if (intervals.length === 0) {
      if (current) {
        result.push(current);
        current = null;
      }
      continue;
    }
    for (
      let intervalIndex = 0;
      intervalIndex < intervals.length;
      intervalIndex += 1
    ) {
      const interval = intervals[intervalIndex];
      if (!interval) {
        continue;
      }
      const fragmentStart = pointAt(start, end, interval.start);
      const fragmentEnd = pointAt(start, end, interval.end);
      const previous = current as Point[] | null;
      const lastPoint = previous?.[previous.length - 1];
      if (
        intervalIndex === 0 &&
        previous &&
        lastPoint &&
        samePoint(lastPoint, fragmentStart)
      ) {
        previous.push(fragmentEnd);
        current = previous;
      } else {
        if (previous) {
          result.push(previous);
        }
        current = [fragmentStart, fragmentEnd];
      }
    }
    const chain = current as Point[] | null;
    const lastPoint = chain?.[chain.length - 1];
    if (!chain || !lastPoint || !samePoint(lastPoint, end)) {
      if (chain) {
        result.push(chain);
        current = null;
      }
    }
  }
  if (current) {
    result.push(current);
  }
  return result.filter(
    fragment =>
      fragment.length >= 2 &&
      distance(fragment[0] as Point, fragment[fragment.length - 1] as Point) >
        0,
  );
}

export interface TraceConnectionPad {
  readonly x: number;
  readonly y: number;
  /** Диаметр отверстия площадки; 0 — сплошная площадка без отверстия. */
  readonly holeDiameterMm: number;
}

/**
 * Окружности, по которым обрезается осевая линия трассы: радиус равен
 * радиусу отверстия. Штрих заканчивается у отверстия плоским торцом
 * (linecap butt), поэтому не закрывает отверстие и не имеет закругления.
 */
export function buildTraceClipCircles(
  pads: readonly TraceConnectionPad[],
): ClipCircle[] {
  return pads
    .filter(
      pad => Number.isFinite(pad.holeDiameterMm) && pad.holeDiameterMm > 0,
    )
    .map(pad => ({ x: pad.x, y: pad.y, radius: pad.holeDiameterMm / 2 }));
}

export function distanceToTrace(
  points: readonly Point[],
  point: Point,
): number {
  let best = Number.POSITIVE_INFINITY;
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    if (!start || !end) {
      continue;
    }
    best = Math.min(best, projectPointOnSegment(point, start, end).distance);
  }
  if (points.length === 1) {
    const only = points[0];
    if (only) {
      best = distance(point, only);
    }
  }
  return best;
}

/** Точки полукруглой перемычки над отрезком (по умолчанию — дугой вверх). */
export function createJumperArcPoints(
  from: Point,
  to: Point,
  segments = 32,
): Point[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < EPSILON || segments < 2) {
    return [];
  }
  let perpendicular = { x: -dy / length, y: dx / length };
  if (perpendicular.y > 0) {
    perpendicular = { x: -perpendicular.x, y: -perpendicular.y };
  } else if (perpendicular.y === 0 && perpendicular.x > 0) {
    perpendicular = { x: -perpendicular.x, y: 0 };
  }
  const midpoint = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const radius = length / 2;
  const points: Point[] = [];
  for (let index = 0; index <= segments; index += 1) {
    const angle = (index / segments) * Math.PI;
    const along = -Math.cos(angle) * radius;
    const across = Math.sin(angle) * radius;
    points.push({
      x: roundNumber(
        midpoint.x + (dx / length) * along + perpendicular.x * across,
      ),
      y: roundNumber(
        midpoint.y + (dy / length) * along + perpendicular.y * across,
      ),
    });
  }
  return points;
}
