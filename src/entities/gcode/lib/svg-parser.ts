/**
 * @fileoverview Разбор SVG-макета в набор заливок и штрихов для генератора G-code.
 *
 * Поддерживается подмножество SVG, которое использует приложение и библиотека
 * компонентов: g, rect, circle, ellipse, line, polyline, polygon, path;
 * атрибуты fill, stroke, stroke-width, stroke-linecap, fill-rule, transform;
 * вложенные g и наследование атрибутов оформления. Скрипты и внешние ресурсы
 * не исполняются.
 */

import { DOMParser } from '@xmldom/xmldom';
import svgPath from 'svgpath';

import { translate } from '@/shared/lib/i18n';
import { distancePointToSegment, EPSILON } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

const FLATTEN_TOLERANCE_MM = 0.02;
const MAX_CURVE_DEPTH = 14;
const NUMBER_PATTERN = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi;
const SHAPE_NAMES = new Set([
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'path',
]);
const SKIPPED_NAMES = new Set([
  'defs',
  'style',
  'title',
  'desc',
  'metadata',
  'clipPath',
  'mask',
  'pattern',
  'marker',
  'symbol',
]);

export type StrokeLineCap = 'butt' | 'round';

export interface StrokeJob {
  kind: 'stroke';
  points: Point[];
  closed: boolean;
  widthMm: number;
  lineCap: StrokeLineCap;
  /** Сколько раз пройти замкнутый контур без подъёма инструмента. */
  repeat?: number;
}

export interface FillJob {
  kind: 'fill';
  paths: Point[][];
  fillRule: 'nonzero' | 'evenodd';
}

export type ToolpathJob = StrokeJob | FillJob;

export interface ParsedSvg {
  widthMm: number | null;
  heightMm: number | null;
  jobs: ToolpathJob[];
  warnings: string[];
}

interface Matrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

interface Paint {
  fill: boolean;
  stroke: boolean;
  strokeWidth: number;
  fillRule: 'nonzero' | 'evenodd';
  lineCap: StrokeLineCap;
}

interface Subpath {
  points: Point[];
  closed: boolean;
}

interface XmlElement {
  nodeType: number;
  localName?: string | null;
  childNodes: ArrayLike<XmlElement>;
  getAttribute(name: string): string | null;
}

const IDENTITY: Matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

function multiplyMatrices(left: Matrix, right: Matrix): Matrix {
  return {
    a: left.a * right.a + left.c * right.b,
    b: left.b * right.a + left.d * right.b,
    c: left.a * right.c + left.c * right.d,
    d: left.b * right.c + left.d * right.d,
    e: left.a * right.e + left.c * right.f + left.e,
    f: left.b * right.e + left.d * right.f + left.f,
  };
}

function applyMatrix(matrix: Matrix, point: Point): Point {
  return {
    x: matrix.a * point.x + matrix.c * point.y + matrix.e,
    y: matrix.b * point.x + matrix.d * point.y + matrix.f,
  };
}

function matrixScale(matrix: Matrix): number {
  const determinant = matrix.a * matrix.d - matrix.b * matrix.c;
  return Math.sqrt(Math.abs(determinant));
}

function parseNumberList(value: string | null): number[] {
  if (!value) {
    return [];
  }
  return (value.match(NUMBER_PATTERN) ?? []).map(Number);
}

function parseTransform(value: string | null): Matrix {
  if (!value) {
    return IDENTITY;
  }
  let matrix = IDENTITY;
  const pattern = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
  let match = pattern.exec(value);
  while (match) {
    const name = match[1] ?? '';
    const numbers = parseNumberList(match[2] ?? '');
    let next: Matrix = IDENTITY;
    if (name === 'matrix' && numbers.length >= 6) {
      next = {
        a: numbers[0] as number,
        b: numbers[1] as number,
        c: numbers[2] as number,
        d: numbers[3] as number,
        e: numbers[4] as number,
        f: numbers[5] as number,
      };
    } else if (name === 'translate' && numbers.length >= 1) {
      next = {
        a: 1,
        b: 0,
        c: 0,
        d: 1,
        e: numbers[0] as number,
        f: numbers[1] ?? 0,
      };
    } else if (name === 'scale' && numbers.length >= 1) {
      const scaleX = numbers[0] as number;
      const scaleY = numbers[1] ?? scaleX;
      next = { a: scaleX, b: 0, c: 0, d: scaleY, e: 0, f: 0 };
    } else if (name === 'rotate' && numbers.length >= 1) {
      const angle = ((numbers[0] as number) * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const rotation: Matrix = { a: cos, b: sin, c: -sin, d: cos, e: 0, f: 0 };
      if (numbers.length >= 3) {
        const centerX = numbers[1] as number;
        const centerY = numbers[2] as number;
        next = multiplyMatrices(
          multiplyMatrices(
            { a: 1, b: 0, c: 0, d: 1, e: centerX, f: centerY },
            rotation,
          ),
          { a: 1, b: 0, c: 0, d: 1, e: -centerX, f: -centerY },
        );
      } else {
        next = rotation;
      }
    } else if (name === 'skewX' && numbers.length >= 1) {
      next = {
        a: 1,
        b: 0,
        c: Math.tan(((numbers[0] as number) * Math.PI) / 180),
        d: 1,
        e: 0,
        f: 0,
      };
    } else if (name === 'skewY' && numbers.length >= 1) {
      next = {
        a: 1,
        b: Math.tan(((numbers[0] as number) * Math.PI) / 180),
        c: 0,
        d: 1,
        e: 0,
        f: 0,
      };
    }
    matrix = multiplyMatrices(matrix, next);
    match = pattern.exec(value);
  }
  return matrix;
}

function isPainted(value: string | null): boolean {
  if (value === null) {
    return false;
  }
  const normalized = value.trim().toLowerCase();
  return (
    normalized !== '' && normalized !== 'none' && normalized !== 'transparent'
  );
}

function resolvePaint(node: XmlElement, parent: Paint): Paint {
  const fillAttr = node.getAttribute('fill');
  const strokeAttr = node.getAttribute('stroke');
  const strokeWidthAttr = node.getAttribute('stroke-width');
  const fillRuleAttr = node.getAttribute('fill-rule');
  const lineCapAttr = node.getAttribute('stroke-linecap');
  const parsedWidth =
    strokeWidthAttr === null ? Number.NaN : Number.parseFloat(strokeWidthAttr);
  return {
    fill: fillAttr === null ? parent.fill : isPainted(fillAttr),
    stroke: strokeAttr === null ? parent.stroke : isPainted(strokeAttr),
    strokeWidth:
      Number.isFinite(parsedWidth) && parsedWidth > 0
        ? parsedWidth
        : parent.strokeWidth,
    fillRule:
      fillRuleAttr === 'evenodd'
        ? 'evenodd'
        : fillRuleAttr === 'nonzero'
          ? 'nonzero'
          : parent.fillRule,
    lineCap:
      lineCapAttr === 'butt' || lineCapAttr === 'round'
        ? lineCapAttr
        : parent.lineCap,
  };
}

function parseNumberAttribute(
  node: XmlElement,
  name: string,
  fallback = 0,
): number {
  const raw = node.getAttribute(name);
  if (raw === null) {
    return fallback;
  }
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) ? value : fallback;
}

function parseLengthAttribute(value: string | null): number | null {
  if (!value) {
    return null;
  }
  const match =
    /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*([a-z%]*)\s*$/i.exec(value);
  if (!match) {
    return null;
  }
  const numeric = Number.parseFloat(match[1] ?? '');
  if (!Number.isFinite(numeric)) {
    return null;
  }
  const unit = (match[2] ?? '').toLowerCase();
  if (unit === '%') {
    return null;
  }
  const factors: Record<string, number> = {
    '': 1,
    mm: 1,
    cm: 10,
    in: 25.4,
    pt: 25.4 / 72,
    pc: 25.4 / 6,
    px: 25.4 / 96,
  };
  const factor = factors[unit];
  return factor === undefined ? null : numeric * factor;
}

function dedupePoints(points: Point[]): Point[] {
  const result: Point[] = [];
  for (const point of points) {
    const previous = result[result.length - 1];
    if (
      !previous ||
      Math.abs(previous.x - point.x) > EPSILON ||
      Math.abs(previous.y - point.y) > EPSILON
    ) {
      result.push(point);
    }
  }
  return result;
}

function circleSteps(radius: number): number {
  if (radius <= 0) {
    return 0;
  }
  const ratio = Math.min(0.99, FLATTEN_TOLERANCE_MM / radius);
  const stepAngle = 2 * Math.acos(1 - ratio);
  if (!Number.isFinite(stepAngle) || stepAngle <= 0) {
    return 32;
  }
  return Math.min(180, Math.max(12, Math.ceil((2 * Math.PI) / stepAngle)));
}

function ellipsePoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  steps: number,
): Point[] {
  const points: Point[] = [];
  for (let index = 0; index < steps; index += 1) {
    const angle = (index / steps) * Math.PI * 2;
    points.push({ x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry });
  }
  return points;
}

function roundedRectPoints(
  x: number,
  y: number,
  width: number,
  height: number,
  rx: number,
  ry: number,
): Point[] {
  const radiusX = Math.min(rx, width / 2);
  const radiusY = Math.min(ry, height / 2);
  if (radiusX <= EPSILON || radiusY <= EPSILON) {
    return [
      { x, y },
      { x: x + width, y },
      { x: x + width, y: y + height },
      { x, y: y + height },
    ];
  }
  const cornerSteps = 8;
  const points: Point[] = [];
  const corners: [number, number, number, number][] = [
    [x + width - radiusX, y + radiusY, -Math.PI / 2, 0],
    [x + width - radiusX, y + height - radiusY, 0, Math.PI / 2],
    [x + radiusX, y + height - radiusY, Math.PI / 2, Math.PI],
    [x + radiusX, y + radiusY, Math.PI, (Math.PI * 3) / 2],
  ];
  for (const [centerX, centerY, startAngle, endAngle] of corners) {
    for (let step = 0; step <= cornerSteps; step += 1) {
      const angle = startAngle + ((endAngle - startAngle) * step) / cornerSteps;
      points.push({
        x: centerX + Math.cos(angle) * radiusX,
        y: centerY + Math.sin(angle) * radiusY,
      });
    }
  }
  return points;
}

function flattenCubic(
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
  tolerance: number,
  depth: number,
  output: Point[],
): void {
  const flatness = Math.max(
    distancePointToSegment(p1, p0, p3),
    distancePointToSegment(p2, p0, p3),
  );
  if (depth >= MAX_CURVE_DEPTH || flatness <= tolerance) {
    output.push(p3);
    return;
  }
  const p01 = midpoint(p0, p1);
  const p12 = midpoint(p1, p2);
  const p23 = midpoint(p2, p3);
  const p012 = midpoint(p01, p12);
  const p123 = midpoint(p12, p23);
  const middle = midpoint(p012, p123);
  flattenCubic(p0, p01, p012, middle, tolerance, depth + 1, output);
  flattenCubic(middle, p123, p23, p3, tolerance, depth + 1, output);
}

function midpoint(first: Point, second: Point): Point {
  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
}

function pointFrom(values: number[], offset: number): Point {
  return { x: values[offset] ?? 0, y: values[offset + 1] ?? 0 };
}

function flattenPathData(d: string, warnings: string[]): Subpath[] {
  const parsed = svgPath(d).abs().unshort().unarc();
  if (parsed.err) {
    warnings.push(translate('errors.gcodePath', { error: parsed.err }));
  }
  const subpaths: Subpath[] = [];
  let current: Subpath | null = null;
  let currentPoint: Point | null = null;
  let subpathStart: Point | null = null;

  const finishSubpath = (closed: boolean): void => {
    if (current && current.points.length > 0) {
      current.closed = closed || current.closed;
      subpaths.push(current);
    }
    current = null;
  };
  const ensureSubpath = (): Subpath | null => {
    if (!current) {
      if (!currentPoint) {
        return null;
      }
      current = { points: [currentPoint], closed: false };
    }
    return current;
  };

  for (const segment of parsed.segments) {
    const command = segment[0];
    switch (command) {
      case 'M': {
        finishSubpath(false);
        const point = pointFrom(segment as unknown as number[], 1);
        current = { points: [point], closed: false };
        currentPoint = point;
        subpathStart = point;
        break;
      }
      case 'L':
      case 'H':
      case 'V': {
        const subpath = ensureSubpath();
        if (!subpath || !currentPoint) {
          break;
        }
        let point: Point;
        if (command === 'L') {
          point = pointFrom(segment as unknown as number[], 1);
        } else if (command === 'H') {
          point = { x: segment[1] as number, y: currentPoint.y };
        } else {
          point = { x: currentPoint.x, y: segment[1] as number };
        }
        subpath.points.push(point);
        currentPoint = point;
        break;
      }
      case 'C': {
        const subpath = ensureSubpath();
        if (!subpath || !currentPoint) {
          break;
        }
        const p1 = pointFrom(segment as unknown as number[], 1);
        const p2 = pointFrom(segment as unknown as number[], 3);
        const p3 = pointFrom(segment as unknown as number[], 5);
        flattenCubic(
          currentPoint,
          p1,
          p2,
          p3,
          FLATTEN_TOLERANCE_MM,
          0,
          subpath.points,
        );
        currentPoint = p3;
        break;
      }
      case 'Q': {
        const subpath = ensureSubpath();
        if (!subpath || !currentPoint) {
          break;
        }
        const control = pointFrom(segment as unknown as number[], 1);
        const end = pointFrom(segment as unknown as number[], 3);
        const firstControl = {
          x: currentPoint.x + (2 / 3) * (control.x - currentPoint.x),
          y: currentPoint.y + (2 / 3) * (control.y - currentPoint.y),
        };
        const secondControl = {
          x: end.x + (2 / 3) * (control.x - end.x),
          y: end.y + (2 / 3) * (control.y - end.y),
        };
        flattenCubic(
          currentPoint,
          firstControl,
          secondControl,
          end,
          FLATTEN_TOLERANCE_MM,
          0,
          subpath.points,
        );
        currentPoint = end;
        break;
      }
      case 'Z': {
        const closedAt: Point | null = currentPoint;
        finishSubpath(true);
        if (subpathStart) {
          currentPoint = subpathStart;
        } else if (closedAt) {
          currentPoint = closedAt;
        }
        subpathStart = currentPoint;
        break;
      }
      default: {
        break;
      }
    }
  }
  finishSubpath(false);
  return subpaths
    .map(subpath => ({ ...subpath, points: dedupePoints(subpath.points) }))
    .filter(subpath => subpath.points.length > 0);
}

function readPointsAttribute(value: string | null): Point[] {
  const numbers = parseNumberList(value);
  const points: Point[] = [];
  for (let index = 0; index + 1 < numbers.length; index += 2) {
    points.push({
      x: numbers[index] as number,
      y: numbers[index + 1] as number,
    });
  }
  return points;
}

function extractSubpaths(
  name: string,
  node: XmlElement,
  warnings: string[],
): Subpath[] {
  if (name === 'rect') {
    const x = parseNumberAttribute(node, 'x');
    const y = parseNumberAttribute(node, 'y');
    const width = parseNumberAttribute(node, 'width');
    const height = parseNumberAttribute(node, 'height');
    if (width <= 0 || height <= 0) {
      return [];
    }
    const rxRaw = node.getAttribute('rx');
    const ryRaw = node.getAttribute('ry');
    let rx = rxRaw === null ? Number.NaN : Number.parseFloat(rxRaw);
    let ry = ryRaw === null ? Number.NaN : Number.parseFloat(ryRaw);
    if (!Number.isFinite(rx) && Number.isFinite(ry)) {
      rx = ry;
    }
    if (!Number.isFinite(ry) && Number.isFinite(rx)) {
      ry = rx;
    }
    if (!Number.isFinite(rx) || !Number.isFinite(ry)) {
      rx = 0;
      ry = 0;
    }
    return [
      {
        points: roundedRectPoints(
          x,
          y,
          width,
          height,
          Math.max(0, rx),
          Math.max(0, ry),
        ),
        closed: true,
      },
    ];
  }
  if (name === 'circle' || name === 'ellipse') {
    const centerX = parseNumberAttribute(node, 'cx');
    const centerY = parseNumberAttribute(node, 'cy');
    const radiusX =
      name === 'circle'
        ? parseNumberAttribute(node, 'r')
        : parseNumberAttribute(node, 'rx');
    const radiusY =
      name === 'circle' ? radiusX : parseNumberAttribute(node, 'ry');
    if (radiusX <= 0 || radiusY <= 0) {
      return [];
    }
    const steps = circleSteps(Math.max(radiusX, radiusY));
    return [
      {
        points: ellipsePoints(centerX, centerY, radiusX, radiusY, steps),
        closed: true,
      },
    ];
  }
  if (name === 'line') {
    return [
      {
        points: [
          {
            x: parseNumberAttribute(node, 'x1'),
            y: parseNumberAttribute(node, 'y1'),
          },
          {
            x: parseNumberAttribute(node, 'x2'),
            y: parseNumberAttribute(node, 'y2'),
          },
        ],
        closed: false,
      },
    ];
  }
  if (name === 'polyline' || name === 'polygon') {
    const points = dedupePoints(
      readPointsAttribute(node.getAttribute('points')),
    );
    return points.length >= 2 ? [{ points, closed: name === 'polygon' }] : [];
  }
  if (name === 'path') {
    return flattenPathData(node.getAttribute('d') ?? '', warnings);
  }
  return [];
}

function readRepeat(value: string | null, fallback: number): number {
  if (value === null) {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 1 ? parsed : 1;
}

function parseDocument(svg: string): XmlElement | null {
  try {
    const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const root = document.documentElement;
    return root ? (root as unknown as XmlElement) : null;
  } catch {
    return null;
  }
}

function walk(
  node: XmlElement,
  matrix: Matrix,
  paint: Paint,
  jobs: ToolpathJob[],
  warnings: string[],
  inheritedHidden: boolean,
  inheritedRepeat: number,
): void {
  if (node.nodeType !== 1) {
    return;
  }
  const name = (node.localName ?? '').toLowerCase();
  if (SKIPPED_NAMES.has(node.localName ?? '') || SKIPPED_NAMES.has(name)) {
    return;
  }
  const hidden =
    inheritedHidden ||
    node.getAttribute('display') === 'none' ||
    node.getAttribute('visibility') === 'hidden';
  const repeat = readRepeat(
    node.getAttribute('data-gcode-repeat'),
    inheritedRepeat,
  );
  if (hidden) {
    return;
  }
  const localMatrix = multiplyMatrices(
    matrix,
    parseTransform(node.getAttribute('transform')),
  );
  const localPaint = resolvePaint(node, paint);

  if (SHAPE_NAMES.has(name)) {
    const subpaths = extractSubpaths(name, node, warnings);
    for (const subpath of subpaths) {
      const transformed = dedupePoints(
        subpath.points.map(point => applyMatrix(localMatrix, point)),
      );
      if (transformed.length === 0) {
        continue;
      }
      if (localPaint.fill && name !== 'line') {
        const paths: Point[][] = [];
        for (const candidate of subpaths) {
          const points = dedupePoints(
            candidate.points.map(point => applyMatrix(localMatrix, point)),
          );
          if (points.length >= 3) {
            paths.push(points);
          }
        }
        if (paths.length > 0) {
          jobs.push({ kind: 'fill', paths, fillRule: localPaint.fillRule });
        }
        break;
      }
    }
    if (localPaint.stroke) {
      const width = localPaint.strokeWidth * matrixScale(localMatrix);
      if (width > EPSILON) {
        for (const subpath of subpaths) {
          const points = dedupePoints(
            subpath.points.map(point => applyMatrix(localMatrix, point)),
          );
          if (points.length >= 2) {
            jobs.push({
              kind: 'stroke',
              points,
              closed: subpath.closed,
              widthMm: width,
              lineCap: localPaint.lineCap,
              ...(repeat > 1 ? { repeat } : {}),
            });
          }
        }
      }
    }
    return;
  }

  for (let index = 0; index < node.childNodes.length; index += 1) {
    const child = node.childNodes[index];
    if (child) {
      walk(child, localMatrix, localPaint, jobs, warnings, hidden, repeat);
    }
  }
}

export function parseSvgArtwork(svg: string): ParsedSvg {
  const warnings: string[] = [];
  const jobs: ToolpathJob[] = [];
  const root = parseDocument(svg);
  if (!root) {
    return {
      widthMm: null,
      heightMm: null,
      jobs,
      warnings: [translate('errors.gcodeParseSvg')],
    };
  }
  const rootName = (root.localName ?? '').toLowerCase();
  if (rootName !== 'svg') {
    return {
      widthMm: null,
      heightMm: null,
      jobs,
      warnings: [translate('errors.gcodeSvgRoot')],
    };
  }
  const viewBoxNumbers = parseNumberList(root.getAttribute('viewBox'));
  const widthMm =
    parseLengthAttribute(root.getAttribute('width')) ??
    (viewBoxNumbers.length >= 3 ? (viewBoxNumbers[2] as number) : null);
  const heightMm =
    parseLengthAttribute(root.getAttribute('height')) ??
    (viewBoxNumbers.length >= 4 ? (viewBoxNumbers[3] as number) : null);
  const rootMatrix = parseTransform(root.getAttribute('transform'));
  const rootPaint = resolvePaint(root, {
    fill: true,
    stroke: false,
    strokeWidth: 1,
    fillRule: 'nonzero',
    lineCap: 'round',
  });
  for (let index = 0; index < root.childNodes.length; index += 1) {
    const child = root.childNodes[index];
    if (child) {
      walk(child, rootMatrix, rootPaint, jobs, warnings, false, 1);
    }
  }
  return { widthMm, heightMm, jobs, warnings };
}
