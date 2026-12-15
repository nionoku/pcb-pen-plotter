/**
 * @fileoverview Геометрия элементов редактора: якоря, границы, попадание
 * указателя и цели привязки.
 */

import { projectComponentPins } from '@/entities/component/lib/pin-projection';
import { getComponent } from '@/entities/component/model/registry';
import type {
  ComponentElement,
  DotElement,
  JumperElement,
  PinElement,
  Schematic,
  SchematicElement,
  TextElement,
  TraceElement,
} from '@/entities/schematic/model/types';
import { getTraceWidthMm } from '@/entities/schematic/model/element-dimensions';
import { distanceToTrace } from '@/entities/schematic/model/trace-geometry';
import { createJumperLinePoints } from '@/entities/schematic/model/trace-geometry';
import { chamferPolyline } from '@/entities/schematic/model/trace-geometry';
import { layoutHersheyText } from '@/shared/lib/hershey/text';
import { boundsOfPoints } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

export interface ElementBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function getElementAnchor(element: SchematicElement): Point {
  if (element.kind === 'trace') {
    return element.points[0] ? { ...element.points[0] } : { x: 0, y: 0 };
  }
  if (element.kind === 'jumper') {
    return { ...element.from };
  }
  return { x: element.x, y: element.y };
}

/**
 * Точка, по которой элемент выравнивается при перемещении. Для компонента
 * это первый вывод: так его выводы остаются на сетке и к ним удобно
 * подключать трассы.
 */
export function getElementAlignmentAnchor(element: SchematicElement): Point {
  if (element.kind === 'component') {
    const definition = getComponent(element.componentId);
    const firstPin = definition
      ? projectComponentPins(definition, element)[0]
      : undefined;
    if (firstPin) {
      return { ...firstPin.world };
    }
  }
  return getElementAnchor(element);
}

export function setTraceCornerChamfer(
  element: TraceElement,
  cornerIndex: number,
  chamferMm: number,
): TraceElement {
  const overrideIndex = cornerIndex - 1;
  if (
    overrideIndex < 0 ||
    overrideIndex >= element.points.length - 2 ||
    !Number.isFinite(chamferMm) ||
    chamferMm < 0
  ) {
    return element;
  }
  const overrides = element.cornerChamfers ? [...element.cornerChamfers] : [];
  while (overrides.length <= overrideIndex) {
    overrides.push(null);
  }
  overrides[overrideIndex] = chamferMm;
  const updated: TraceElement = { ...element, cornerChamfers: overrides };
  delete updated.alignment;
  return updated;
}

export function translateElement(
  element: SchematicElement,
  dx: number,
  dy: number,
): SchematicElement {
  if (element.kind === 'trace') {
    const translated: TraceElement = {
      ...element,
      points: element.points.map(point => ({
        x: point.x + dx,
        y: point.y + dy,
      })),
    };
    if (element.alignment) {
      translated.alignment = {
        ...element.alignment,
        sourcePoints: element.alignment.sourcePoints.map(point => ({
          x: point.x + dx,
          y: point.y + dy,
        })),
      };
    }
    return translated;
  }
  if (element.kind === 'pin' || element.kind === 'dot') {
    return { ...element, x: element.x + dx, y: element.y + dy };
  }
  if (element.kind === 'text') {
    return { ...element, x: element.x + dx, y: element.y + dy };
  }
  if (element.kind === 'jumper') {
    return {
      ...element,
      from: { x: element.from.x + dx, y: element.from.y + dy },
      to: { x: element.to.x + dx, y: element.to.y + dy },
    };
  }
  return { ...element, x: element.x + dx, y: element.y + dy };
}

function rotatePoint(point: Point, center: Point, angleDeg: number): Point {
  const angle = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

function boundsFromPoints(points: readonly Point[]): ElementBounds | null {
  const bounds = boundsOfPoints(points);
  return bounds ? { ...bounds } : null;
}

function textLocalBounds(element: TextElement): ElementBounds | null {
  const layout = layoutHersheyText(element.text);
  if (!layout.hasInk) {
    return null;
  }
  const size =
    Number.isFinite(element.sizeMm) && element.sizeMm > 0 ? element.sizeMm : 1;
  const shift = -(layout.inkMinX + layout.inkMaxX) / 2;
  return {
    minX: (layout.inkMinX + shift) * size,
    maxX: (layout.inkMaxX + shift) * size,
    minY: -layout.inkMaxY * size + size / 2,
    maxY: -layout.inkMinY * size + size / 2,
  };
}

function textBounds(element: TextElement): ElementBounds | null {
  const local = textLocalBounds(element);
  if (!local) {
    return null;
  }
  const center = { x: element.x, y: element.y };
  const corners = [
    { x: element.x + local.minX, y: element.y + local.minY },
    { x: element.x + local.maxX, y: element.y + local.minY },
    { x: element.x + local.maxX, y: element.y + local.maxY },
    { x: element.x + local.minX, y: element.y + local.maxY },
  ].map(point => rotatePoint(point, center, element.rotationDeg));
  return boundsFromPoints(corners);
}

function componentBounds(element: ComponentElement): ElementBounds | null {
  const definition = getComponent(element.componentId);
  if (!definition) {
    return null;
  }
  const { widthMm, heightMm } = definition.sizeMm;
  const center = { x: widthMm / 2, y: heightMm / 2 };
  const localCorners = [
    { x: 0, y: 0 },
    { x: widthMm, y: 0 },
    { x: widthMm, y: heightMm },
    { x: 0, y: heightMm },
  ];
  const corners = localCorners.map(point => {
    const rotated = rotatePoint(point, center, element.rotationDeg);
    return { x: element.x + rotated.x, y: element.y + rotated.y };
  });
  return boundsFromPoints(corners);
}

function traceBounds(
  element: TraceElement,
  schematic: Schematic,
): ElementBounds | null {
  const points = chamferPolyline(
    element.points,
    schematic.settings.chamferMm,
    element.cornerChamfers,
  );
  const bounds = boundsOfPoints(points);
  if (!bounds) {
    return null;
  }
  const half = getTraceWidthMm(element, schematic.settings) / 2;
  return {
    minX: bounds.minX - half,
    minY: bounds.minY - half,
    maxX: bounds.maxX + half,
    maxY: bounds.maxY + half,
  };
}

function jumperBounds(
  element: JumperElement,
  schematic: Schematic,
): ElementBounds | null {
  const points = createJumperLinePoints(element.from, element.to);
  if (points.length === 0) {
    return null;
  }
  const bounds = boundsFromPoints(points);
  if (!bounds) {
    return null;
  }
  const half = schematic.settings.silkWidthMm / 2;
  return {
    minX: bounds.minX - half,
    minY: bounds.minY - half,
    maxX: bounds.maxX + half,
    maxY: bounds.maxY + half,
  };
}

function pinBounds(element: PinElement, schematic: Schematic): ElementBounds {
  const radius = schematic.settings.pinDiameterMm / 2;
  return {
    minX: element.x - radius,
    minY: element.y - radius,
    maxX: element.x + radius,
    maxY: element.y + radius,
  };
}

function dotBounds(element: DotElement, schematic: Schematic): ElementBounds {
  const radius = schematic.settings.traceWidthMm / 2;
  return {
    minX: element.x - radius,
    minY: element.y - radius,
    maxX: element.x + radius,
    maxY: element.y + radius,
  };
}

export function getElementsBounds(
  elements: readonly SchematicElement[],
  schematic: Schematic,
): ElementBounds | null {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let found = false;
  for (const element of elements) {
    const bounds = getElementBounds(element, schematic);
    if (!bounds) {
      continue;
    }
    found = true;
    minX = Math.min(minX, bounds.minX);
    minY = Math.min(minY, bounds.minY);
    maxX = Math.max(maxX, bounds.maxX);
    maxY = Math.max(maxY, bounds.maxY);
  }
  return found ? { minX, minY, maxX, maxY } : null;
}

export function getSchematicBounds(schematic: Schematic): ElementBounds | null {
  return getElementsBounds(schematic.elements, schematic);
}

export function getElementBounds(
  element: SchematicElement,
  schematic: Schematic,
): ElementBounds | null {
  if (element.kind === 'trace') {
    return traceBounds(element, schematic);
  }
  if (element.kind === 'pin') {
    return pinBounds(element, schematic);
  }
  if (element.kind === 'dot') {
    return dotBounds(element, schematic);
  }
  if (element.kind === 'text') {
    return textBounds(element);
  }
  if (element.kind === 'jumper') {
    return jumperBounds(element, schematic);
  }
  return componentBounds(element);
}

function pointInBounds(
  point: Point,
  bounds: ElementBounds,
  tolerance: number,
): boolean {
  return (
    point.x >= bounds.minX - tolerance &&
    point.x <= bounds.maxX + tolerance &&
    point.y >= bounds.minY - tolerance &&
    point.y <= bounds.maxY + tolerance
  );
}

function hitsText(
  element: TextElement,
  point: Point,
  tolerance: number,
): boolean {
  const local = textLocalBounds(element);
  if (!local) {
    return false;
  }
  const center = { x: element.x, y: element.y };
  const relative = rotatePoint(
    { x: point.x - center.x, y: point.y - center.y },
    { x: 0, y: 0 },
    -element.rotationDeg,
  );
  return pointInBounds(relative, local, tolerance);
}

function hitsComponent(
  element: ComponentElement,
  point: Point,
  tolerance: number,
): boolean {
  const definition = getComponent(element.componentId);
  if (!definition) {
    return false;
  }
  const { widthMm, heightMm } = definition.sizeMm;
  const center = { x: widthMm / 2, y: heightMm / 2 };
  const relative = rotatePoint(
    { x: point.x - element.x, y: point.y - element.y },
    center,
    -element.rotationDeg,
  );
  return (
    relative.x >= -tolerance &&
    relative.x <= widthMm + tolerance &&
    relative.y >= -tolerance &&
    relative.y <= heightMm + tolerance
  );
}

export function hitTestElements(
  schematic: Schematic,
  point: Point,
  toleranceMm: number,
): string | null {
  const elements = schematic.elements;
  const tolerance = Math.max(0, toleranceMm);
  for (let index = elements.length - 1; index >= 0; index -= 1) {
    const element = elements[index];
    if (!element) {
      continue;
    }
    if (element.kind === 'text' && hitsText(element, point, tolerance)) {
      return element.id;
    }
  }
  for (let index = elements.length - 1; index >= 0; index -= 1) {
    const element = elements[index];
    if (!element) {
      continue;
    }
    if (element.kind === 'jumper') {
      const points = createJumperLinePoints(element.from, element.to);
      if (
        distanceToTrace(points, point) <=
        schematic.settings.silkWidthMm / 2 + tolerance
      ) {
        return element.id;
      }
    }
  }
  for (let index = elements.length - 1; index >= 0; index -= 1) {
    const element = elements[index];
    if (!element) {
      continue;
    }
    if (
      element.kind === 'component' &&
      hitsComponent(element, point, tolerance)
    ) {
      return element.id;
    }
  }
  for (let index = elements.length - 1; index >= 0; index -= 1) {
    const element = elements[index];
    if (!element || element.kind !== 'pin') {
      continue;
    }
    const radius = schematic.settings.pinDiameterMm / 2 + tolerance;
    if (Math.hypot(point.x - element.x, point.y - element.y) <= radius) {
      return element.id;
    }
  }
  for (let index = elements.length - 1; index >= 0; index -= 1) {
    const element = elements[index];
    if (!element || element.kind !== 'dot') {
      continue;
    }
    if (
      Math.hypot(point.x - element.x, point.y - element.y) <=
      schematic.settings.traceWidthMm / 2 + tolerance
    ) {
      return element.id;
    }
  }
  for (let index = elements.length - 1; index >= 0; index -= 1) {
    const element = elements[index];
    if (!element || element.kind !== 'trace') {
      continue;
    }
    const points = chamferPolyline(
      element.points,
      schematic.settings.chamferMm,
      element.cornerChamfers,
    );
    if (
      distanceToTrace(points, point) <=
      getTraceWidthMm(element, schematic.settings) / 2 + tolerance
    ) {
      return element.id;
    }
  }
  return null;
}

export function collectSnapTargets(schematic: Schematic): Point[] {
  const targets: Point[] = [];
  for (const element of schematic.elements) {
    if (element.kind === 'trace') {
      const first = element.points[0];
      const last = element.points[element.points.length - 1];
      if (first) {
        targets.push({ x: first.x, y: first.y });
      }
      if (last) {
        targets.push({ x: last.x, y: last.y });
      }
    } else if (element.kind === 'jumper') {
      targets.push(
        { x: element.from.x, y: element.from.y },
        { x: element.to.x, y: element.to.y },
      );
    }
  }
  return targets;
}

/**
 * Цели привязки для трассы: кроме концов трасс и перемычек это центры
 * схематических пинов, выводов компонентов и временных точек, чтобы линия
 * точно приходила в цель.
 */
export function collectLineSnapTargets(schematic: Schematic): Point[] {
  const targets = collectSnapTargets(schematic);
  for (const element of schematic.elements) {
    if (element.kind === 'pin') {
      targets.push({ x: element.x, y: element.y });
    } else if (element.kind === 'component') {
      const definition = getComponent(element.componentId);
      if (!definition) {
        continue;
      }
      for (const { world } of projectComponentPins(definition, element)) {
        targets.push(world);
      }
    } else if (element.kind === 'dot') {
      targets.push({ x: element.x, y: element.y });
    }
  }
  return targets;
}
