/**
 * @fileoverview Проверка правил трассировки: у трассы должен быть хотя бы
 * один конец в пине, второй может быть ответвлением от другой трассы;
 * пересечения в середине и наложения — ошибки.
 */

import { distance, EPSILON } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

import {
  CONNECTION_TOLERANCE_MM,
  collectPinTargets,
} from './trace-connections';
import { chamferPolyline, distanceToTrace } from './trace-geometry';
import type { Schematic, TraceElement } from './types';

export type TraceEndpoint = 'start' | 'end';

export interface TraceEndpointIssue {
  readonly kind: 'unconnected-endpoint';
  readonly traceId: string;
  readonly endpoint: TraceEndpoint;
  readonly point: Point;
}

export interface TraceCrossingIssue {
  readonly kind: 'crossing';
  readonly traceIds: readonly [string, string];
  readonly point: Point;
}

export interface TraceSelfCrossingIssue {
  readonly kind: 'self-crossing';
  readonly traceId: string;
  readonly point: Point;
}

export interface TraceWithoutPinIssue {
  readonly kind: 'trace-without-pin';
  readonly traceId: string;
}

export type TraceRoutingIssue =
  | TraceEndpointIssue
  | TraceCrossingIssue
  | TraceSelfCrossingIssue
  | TraceWithoutPinIssue;

interface TraceGeometry {
  readonly trace: TraceElement;
  readonly points: Point[];
  readonly start: Point;
  readonly end: Point;
}

interface TraceSegment {
  readonly start: Point;
  readonly end: Point;
}

interface SegmentIntersection {
  readonly point: Point;
  readonly overlap: boolean;
}

function buildTraceGeometry(schematic: Schematic): TraceGeometry[] {
  const result: TraceGeometry[] = [];
  for (const element of schematic.elements) {
    if (element.kind !== 'trace') {
      continue;
    }
    const points = chamferPolyline(
      element.points,
      schematic.settings.chamferMm,
      element.cornerChamfers,
    );
    const start = points[0];
    const end = points[points.length - 1];
    if (!start || !end) {
      continue;
    }
    result.push({ trace: element, points, start, end });
  }
  return result;
}

function segmentsOf(points: readonly Point[]): TraceSegment[] {
  const segments: TraceSegment[] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    if (!start || !end || distance(start, end) <= EPSILON) {
      continue;
    }
    segments.push({ start, end });
  }
  return segments;
}

function cross(first: Point, second: Point): number {
  return first.x * second.y - first.y * second.x;
}

function subtract(first: Point, second: Point): Point {
  return { x: first.x - second.x, y: first.y - second.y };
}

/**
 * Находит точку пересечения отрезков. Для коллинеарного перекрытия
 * возвращает начало общей части и признак перекрытия.
 */
function segmentIntersection(
  firstStart: Point,
  firstEnd: Point,
  secondStart: Point,
  secondEnd: Point,
): SegmentIntersection | null {
  const firstVector = subtract(firstEnd, firstStart);
  const secondVector = subtract(secondEnd, secondStart);
  const firstLength = distance(firstStart, firstEnd);
  const secondLength = distance(secondStart, secondEnd);
  if (firstLength <= EPSILON || secondLength <= EPSILON) {
    return null;
  }

  const offset = subtract(secondStart, firstStart);
  const denominator = cross(firstVector, secondVector);
  if (Math.abs(denominator) <= EPSILON * firstLength * secondLength) {
    const distanceToLine = Math.abs(cross(offset, firstVector)) / firstLength;
    if (distanceToLine > EPSILON) {
      return null;
    }
    const firstSquared = firstLength * firstLength;
    const start = Math.max(
      0,
      Math.min(
        (offset.x * firstVector.x + offset.y * firstVector.y) / firstSquared,
        ((secondEnd.x - firstStart.x) * firstVector.x +
          (secondEnd.y - firstStart.y) * firstVector.y) /
          firstSquared,
      ),
    );
    const end = Math.min(
      1,
      Math.max(
        (offset.x * firstVector.x + offset.y * firstVector.y) / firstSquared,
        ((secondEnd.x - firstStart.x) * firstVector.x +
          (secondEnd.y - firstStart.y) * firstVector.y) /
          firstSquared,
      ),
    );
    if (start > end + EPSILON) {
      return null;
    }
    return {
      point: {
        x: firstStart.x + firstVector.x * start,
        y: firstStart.y + firstVector.y * start,
      },
      overlap: (end - start) * firstLength > EPSILON,
    };
  }

  const t = cross(offset, secondVector) / denominator;
  const u = cross(offset, firstVector) / denominator;
  if (t < -EPSILON || t > 1 + EPSILON || u < -EPSILON || u > 1 + EPSILON) {
    return null;
  }
  const clampedT = Math.min(1, Math.max(0, t));
  return {
    point: {
      x: firstStart.x + firstVector.x * clampedT,
      y: firstStart.y + firstVector.y * clampedT,
    },
    overlap: false,
  };
}

function atPoint(first: Point, second: Point): boolean {
  return distance(first, second) <= CONNECTION_TOLERANCE_MM;
}

function isEndpoint(point: Point, geometry: TraceGeometry): boolean {
  return atPoint(point, geometry.start) || atPoint(point, geometry.end);
}

function isAtPin(point: Point, pins: readonly Point[]): boolean {
  return pins.some(pin => atPoint(point, pin));
}

function isBranch(
  point: Point,
  geometry: TraceGeometry,
  geometries: readonly TraceGeometry[],
): boolean {
  return geometries.some(
    candidate =>
      candidate.trace.id !== geometry.trace.id &&
      distanceToTrace(candidate.points, point) <= CONNECTION_TOLERANCE_MM,
  );
}

function collectEndpointIssues(
  geometries: readonly TraceGeometry[],
  pinPoints: readonly Point[],
): Array<TraceEndpointIssue | TraceWithoutPinIssue> {
  const issues: Array<TraceEndpointIssue | TraceWithoutPinIssue> = [];
  for (const geometry of geometries) {
    const endpoints: Array<{ endpoint: TraceEndpoint; point: Point }> = [
      { endpoint: 'start', point: geometry.start },
      { endpoint: 'end', point: geometry.end },
    ];
    let pinEndpoints = 0;
    let branchEndpoints = 0;
    for (const { endpoint, point } of endpoints) {
      if (isAtPin(point, pinPoints)) {
        pinEndpoints += 1;
        continue;
      }
      if (isBranch(point, geometry, geometries)) {
        branchEndpoints += 1;
        continue;
      }
      issues.push({
        kind: 'unconnected-endpoint',
        traceId: geometry.trace.id,
        endpoint,
        point,
      });
    }
    if (pinEndpoints === 0 && branchEndpoints === endpoints.length) {
      issues.push({
        kind: 'trace-without-pin',
        traceId: geometry.trace.id,
      });
    }
  }
  return issues;
}

function containsCrossing(
  issues: readonly TraceCrossingIssue[],
  traceIds: readonly [string, string],
  point: Point,
): boolean {
  return issues.some(
    issue =>
      issue.traceIds[0] === traceIds[0] &&
      issue.traceIds[1] === traceIds[1] &&
      atPoint(issue.point, point),
  );
}

function containsSelfCrossing(
  issues: readonly TraceSelfCrossingIssue[],
  traceId: string,
  point: Point,
): boolean {
  return issues.some(
    issue => issue.traceId === traceId && atPoint(issue.point, point),
  );
}

function collectCrossingIssues(
  geometries: readonly TraceGeometry[],
): TraceRoutingIssue[] {
  const crossings: TraceCrossingIssue[] = [];
  const selfCrossings: TraceSelfCrossingIssue[] = [];

  for (let firstIndex = 0; firstIndex < geometries.length; firstIndex += 1) {
    const first = geometries[firstIndex];
    if (!first) {
      continue;
    }
    const firstSegments = segmentsOf(first.points);
    for (
      let secondIndex = firstIndex + 1;
      secondIndex < geometries.length;
      secondIndex += 1
    ) {
      const second = geometries[secondIndex];
      if (!second) {
        continue;
      }
      const secondSegments = segmentsOf(second.points);
      const traceIds: readonly [string, string] = [
        first.trace.id,
        second.trace.id,
      ];
      for (const firstSegment of firstSegments) {
        for (const secondSegment of secondSegments) {
          const hit = segmentIntersection(
            firstSegment.start,
            firstSegment.end,
            secondSegment.start,
            secondSegment.end,
          );
          if (!hit) {
            continue;
          }
          if (
            !hit.overlap &&
            (isEndpoint(hit.point, first) || isEndpoint(hit.point, second))
          ) {
            continue;
          }
          if (!containsCrossing(crossings, traceIds, hit.point)) {
            crossings.push({
              kind: 'crossing',
              traceIds,
              point: hit.point,
            });
          }
        }
      }
    }
  }

  for (const geometry of geometries) {
    const segments = segmentsOf(geometry.points);
    for (let firstIndex = 0; firstIndex < segments.length; firstIndex += 1) {
      const first = segments[firstIndex];
      if (!first) {
        continue;
      }
      for (
        let secondIndex = firstIndex + 2;
        secondIndex < segments.length;
        secondIndex += 1
      ) {
        const second = segments[secondIndex];
        if (!second) {
          continue;
        }
        const hit = segmentIntersection(
          first.start,
          first.end,
          second.start,
          second.end,
        );
        if (!hit) {
          continue;
        }
        if (!hit.overlap && isEndpoint(hit.point, geometry)) {
          continue;
        }
        if (
          !containsSelfCrossing(selfCrossings, geometry.trace.id, hit.point)
        ) {
          selfCrossings.push({
            kind: 'self-crossing',
            traceId: geometry.trace.id,
            point: hit.point,
          });
        }
      }
    }
  }

  return [...crossings, ...selfCrossings];
}

export function validateTraceRouting(
  schematic: Schematic,
): TraceRoutingIssue[] {
  const geometries = buildTraceGeometry(schematic);
  const pinPoints = collectPinTargets(schematic.elements).map(
    target => target.point,
  );
  return [
    ...collectEndpointIssues(geometries, pinPoints),
    ...collectCrossingIssues(geometries),
  ];
}
