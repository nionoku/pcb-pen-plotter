/**
 * @fileoverview Превращение штрихов и заливок в проходы маркера.
 *
 * Широкий штрих раскладывается на центральный проход и контурные проходы,
 * смещённые внутрь от границы штриха. Ширина маркера P: первый контурный
 * проход идёт на расстоянии P/2 от границы, каждый следующий — ещё на P
 * глубже. Заливки раскладываются аналогично, с сохранением отверстий.
 */

import {
  Clipper,
  ClipperOffset,
  EndType,
  JoinType,
  PolyFillType,
} from 'clipper-lib';
import type { Path, Paths } from 'clipper-lib';

import { EPSILON, samePoint } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

import type { FillJob, StrokeJob, ToolpathJob } from './svg-parser';

export interface ToolpathPass {
  points: Point[];
  closed: boolean;
}

const SCALE = 10000;
const ARC_TOLERANCE = 0.02 * SCALE;
const AREA_EPSILON = 1e-6 * SCALE * SCALE;

function toIntPath(points: readonly Point[]): Path {
  return points.map(point => ({
    X: Math.round(point.x * SCALE),
    Y: Math.round(point.y * SCALE),
  }));
}

function fromIntPath(path: readonly { X: number; Y: number }[]): Point[] {
  return path.map(point => ({ x: point.X / SCALE, y: point.Y / SCALE }));
}

function validContours(paths: Paths): Path[] {
  return paths.filter(
    path => path.length >= 3 && Math.abs(Clipper.Area(path)) > AREA_EPSILON,
  );
}

function simplify(paths: Paths, fillRule: 'nonzero' | 'evenodd'): Paths {
  if (paths.length === 0) {
    return [];
  }
  const fillType =
    fillRule === 'evenodd' ? PolyFillType.pftEvenOdd : PolyFillType.pftNonZero;
  return Clipper.SimplifyPolygons(paths, fillType);
}

function offsetClosedRegion(paths: Paths, deltaMm: number): Paths {
  if (paths.length === 0) {
    return [];
  }
  const offset = new ClipperOffset(2, ARC_TOLERANCE);
  offset.AddPaths(paths, JoinType.jtRound, EndType.etClosedPolygon);
  const solution: Paths = [];
  offset.Execute(solution, deltaMm * SCALE);
  return validContours(solution);
}

function buildStrokeOutline(
  points: readonly Point[],
  widthMm: number,
  closed: boolean,
): Paths {
  const offset = new ClipperOffset(2, ARC_TOLERANCE);
  offset.AddPath(
    toIntPath(points),
    JoinType.jtRound,
    closed ? EndType.etClosedLine : EndType.etOpenRound,
  );
  const solution: Paths = [];
  offset.Execute(solution, (widthMm / 2) * SCALE);
  return validContours(solution);
}

function normalizeStrokePoints(
  points: readonly Point[],
  closed: boolean,
): Point[] {
  const result = points.map(point => ({ x: point.x, y: point.y }));
  if (closed && result.length > 1) {
    const first = result[0];
    const last = result[result.length - 1];
    if (first && last && samePoint(first, last)) {
      result.pop();
    }
  }
  return result;
}

/**
 * Проходы для штриха. Центральный проход идет первым, затем — контурные.
 */
export function strokePasses(
  points: readonly Point[],
  widthMm: number,
  penWidthMm: number,
  closed: boolean,
): ToolpathPass[] {
  if (points.length < 2 || widthMm <= EPSILON || penWidthMm <= EPSILON) {
    return [];
  }
  const normalized = normalizeStrokePoints(points, closed);
  if (normalized.length < 2) {
    return [];
  }
  const centerline: ToolpathPass = { points: normalized, closed };
  const outline = buildStrokeOutline(normalized, widthMm, closed);
  if (outline.length === 0) {
    return [centerline];
  }
  const passes: ToolpathPass[] = [centerline];
  let remaining: Paths = outline;
  for (;;) {
    const inner = offsetClosedRegion(remaining, -penWidthMm / 2);
    if (inner.length === 0) {
      break;
    }
    for (const contour of inner) {
      passes.push({ points: fromIntPath(contour), closed: true });
    }
    remaining = offsetClosedRegion(remaining, -penWidthMm);
  }
  return passes;
}

/**
 * Проходы для заливки. Отверстия сохраняются как контуры области.
 */
export function fillPasses(
  polygons: readonly (readonly Point[])[],
  fillRule: 'nonzero' | 'evenodd',
  penWidthMm: number,
): ToolpathPass[] {
  if (penWidthMm <= EPSILON) {
    return [];
  }
  const region = simplify(
    polygons
      .filter(points => points.length >= 3)
      .map(points => toIntPath(points)),
    fillRule,
  );
  if (region.length === 0) {
    return [];
  }
  const passes: ToolpathPass[] = [];
  let remaining: Paths = region;
  for (;;) {
    const inner = offsetClosedRegion(remaining, -penWidthMm / 2);
    if (inner.length === 0) {
      break;
    }
    for (const contour of inner) {
      passes.push({ points: fromIntPath(contour), closed: true });
    }
    remaining = offsetClosedRegion(remaining, -penWidthMm);
  }
  for (const contour of validContours(remaining)) {
    passes.push({ points: fromIntPath(contour), closed: true });
  }
  return passes;
}

function isStrokeJob(job: ToolpathJob): job is StrokeJob {
  return job.kind === 'stroke';
}

function isFillJob(job: ToolpathJob): job is FillJob {
  return job.kind === 'fill';
}

export function collectPasses(
  jobs: readonly ToolpathJob[],
  penWidthMm: number,
): ToolpathPass[] {
  const passes: ToolpathPass[] = [];
  for (const job of jobs) {
    if (isStrokeJob(job)) {
      passes.push(
        ...strokePasses(job.points, job.widthMm, penWidthMm, job.closed),
      );
    } else if (isFillJob(job)) {
      passes.push(...fillPasses(job.paths, job.fillRule, penWidthMm));
    }
  }
  return passes.filter(pass => pass.points.length >= 2);
}
