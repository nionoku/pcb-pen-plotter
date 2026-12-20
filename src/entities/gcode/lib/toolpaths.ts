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

import { EPSILON, distance, samePoint } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

import type {
  FillJob,
  StrokeJob,
  StrokeLineCap,
  ToolpathJob,
} from './svg-parser';

export interface ToolpathPass {
  points: Point[];
  closed: boolean;
  repeat?: number;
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
  lineCap: StrokeLineCap,
): Paths {
  const offset = new ClipperOffset(2, ARC_TOLERANCE);
  offset.AddPath(
    toIntPath(points),
    JoinType.jtRound,
    closed
      ? EndType.etClosedLine
      : lineCap === 'butt'
        ? EndType.etOpenButt
        : EndType.etOpenRound,
  );
  const solution: Paths = [];
  offset.Execute(solution, (widthMm / 2) * SCALE);
  return validContours(solution);
}

/**
 * Укорачивает открытую ломаную с двух концов на заданное расстояние.
 * Нужна для штрихов с плоским торцом: круглый след маркера не должен
 * выходить за торец.
 */
function trimOpenPath(points: readonly Point[], trimMm: number): Point[] {
  if (points.length < 2 || trimMm <= EPSILON) {
    return points.map(point => ({ ...point }));
  }
  const cumulative: number[] = [0];
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    if (!previous || !current) {
      continue;
    }
    cumulative.push((cumulative[index - 1] ?? 0) + distance(previous, current));
  }
  const total = cumulative[cumulative.length - 1] ?? 0;
  const startDistance = trimMm;
  const endDistance = total - trimMm;
  if (endDistance <= startDistance + EPSILON) {
    return [];
  }
  const pointAt = (target: number): Point | null => {
    const first = points[0];
    const last = points[points.length - 1];
    if (!first || !last) {
      return null;
    }
    if (target <= EPSILON) {
      return { x: first.x, y: first.y };
    }
    if (target >= total - EPSILON) {
      return { x: last.x, y: last.y };
    }
    for (let index = 1; index < points.length; index += 1) {
      const start = points[index - 1];
      const end = points[index];
      const before = cumulative[index - 1] ?? 0;
      const after = cumulative[index] ?? before;
      if (!start || !end || after < target - EPSILON) {
        continue;
      }
      const length = after - before;
      if (length <= EPSILON) {
        continue;
      }
      const t = (target - before) / length;
      return {
        x: start.x + (end.x - start.x) * t,
        y: start.y + (end.y - start.y) * t,
      };
    }
    return null;
  };
  const startPoint = pointAt(startDistance);
  const endPoint = pointAt(endDistance);
  if (!startPoint || !endPoint) {
    return [];
  }
  const result: Point[] = [startPoint];
  for (let index = 1; index < points.length - 1; index += 1) {
    const pointDistance = cumulative[index] ?? 0;
    const point = points[index];
    if (
      point &&
      pointDistance > startDistance + EPSILON &&
      pointDistance < endDistance - EPSILON
    ) {
      result.push({ x: point.x, y: point.y });
    }
  }
  const last = result[result.length - 1];
  if (!last || !samePoint(last, endPoint)) {
    result.push(endPoint);
  }
  return result;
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
  lineCap: StrokeLineCap = 'round',
): ToolpathPass[] {
  if (points.length < 2 || widthMm <= EPSILON || penWidthMm <= EPSILON) {
    return [];
  }
  const normalized = normalizeStrokePoints(points, closed);
  if (normalized.length < 2) {
    return [];
  }
  const centerline: ToolpathPass = { points: normalized, closed };
  const outline = buildStrokeOutline(normalized, widthMm, closed, lineCap);
  if (outline.length === 0) {
    return [centerline];
  }
  const contours: ToolpathPass[] = [];
  let remaining: Paths = outline;
  for (;;) {
    const inner = offsetClosedRegion(remaining, -penWidthMm / 2);
    if (inner.length === 0) {
      break;
    }
    for (const contour of inner) {
      contours.push({ points: fromIntPath(contour), closed: true });
    }
    remaining = offsetClosedRegion(remaining, -penWidthMm);
  }
  const passes: ToolpathPass[] = [];
  if (lineCap === 'butt' && !closed && contours.length > 0) {
    const trimmed = trimOpenPath(normalized, penWidthMm / 2);
    if (trimmed.length >= 2) {
      passes.push({ points: trimmed, closed: false });
    }
  } else {
    passes.push(centerline);
  }
  passes.push(...contours);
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
      const generated = strokePasses(
        job.points,
        job.widthMm,
        penWidthMm,
        job.closed,
        job.lineCap,
      );
      passes.push(
        ...generated.map(pass =>
          job.repeat && job.repeat > 1 ? { ...pass, repeat: job.repeat } : pass,
        ),
      );
    } else if (isFillJob(job)) {
      passes.push(...fillPasses(job.paths, job.fillRule, penWidthMm));
    }
  }
  return passes.filter(pass => pass.points.length >= 2);
}
