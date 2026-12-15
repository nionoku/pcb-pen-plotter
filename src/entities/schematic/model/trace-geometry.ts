/**
 * @fileoverview Геометрия трасс: фаски и разрыв линий пинами.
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
): Point[] {
  const source = normalizeTracePoints(points);
  if (source.length < 3 || !Number.isFinite(chamferMm) || chamferMm <= 0) {
    return source;
  }
  const result: Point[] = [{ ...(source[0] as Point) }];
  for (let index = 1; index < source.length - 1; index += 1) {
    const previous = source[index - 1];
    const current = source[index];
    const next = source[index + 1];
    if (!previous || !current || !next) {
      continue;
    }
    const previousLength = distance(previous, current);
    const nextLength = distance(current, next);
    const cut = Math.min(chamferMm, previousLength * 0.45, nextLength * 0.45);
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

export function buildPinClipCircles(
  pins: readonly { x: number; y: number }[],
  pinDiameterMm: number,
  traceWidthMm: number,
): ClipCircle[] {
  const radius = pinDiameterMm / 2 + traceWidthMm / 2;
  return pins.map(pin => ({ x: pin.x, y: pin.y, radius }));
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
