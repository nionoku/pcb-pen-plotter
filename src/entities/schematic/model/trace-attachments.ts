/**
 * @fileoverview Привязка концов трасс к пинам и перестройка линии.
 *
 * Линия, конец которой привязан к пину, всегда проходит через центр пина.
 * Выровненная линия при перемещении пина сохраняет горизонтальные и
 * вертикальные сегменты; произвольная линия тянет привязанные концы.
 */

import { projectComponentPins } from '@/entities/component/lib/pin-projection';
import { getComponent } from '@/entities/component/model/registry';
import { EPSILON, samePoint } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

import type {
  ComponentElement,
  PinElement,
  SchematicElement,
  TraceElement,
  TraceEndpointAttachment,
} from './types';

type Orientation = 'H' | 'V';

interface AttachmentIndex {
  readonly pins: Map<string, PinElement>;
  readonly components: Map<string, ComponentElement>;
  readonly componentPinPoints: Map<string, Point | null>;
}

function buildAttachmentIndex(
  elements: readonly SchematicElement[],
): AttachmentIndex {
  const pins = new Map<string, PinElement>();
  const components = new Map<string, ComponentElement>();
  for (const element of elements) {
    if (element.kind === 'pin') {
      pins.set(element.id, element);
    } else if (element.kind === 'component') {
      components.set(element.id, element);
    }
  }
  return { pins, components, componentPinPoints: new Map() };
}

function resolveAttachment(
  index: AttachmentIndex,
  attachment: TraceEndpointAttachment,
): Point | null {
  if (attachment.kind === 'pin') {
    const pin = index.pins.get(attachment.elementId);
    return pin ? { x: pin.x, y: pin.y } : null;
  }
  const component = index.components.get(attachment.componentId);
  if (!component) {
    return null;
  }
  const cacheKey = `${component.id}\u0000${attachment.pinId}`;
  const cached = index.componentPinPoints.get(cacheKey);
  if (cached !== undefined) {
    return cached ? { x: cached.x, y: cached.y } : null;
  }
  const definition = getComponent(component.componentId);
  const pin = definition
    ? projectComponentPins(definition, component).find(
        candidate => candidate.pin.id === attachment.pinId,
      )
    : undefined;
  const point = pin ? { ...pin.world } : null;
  index.componentPinPoints.set(
    cacheKey,
    point ? { x: point.x, y: point.y } : null,
  );
  return point;
}

function orientationOf(start: Point, end: Point): Orientation | null {
  const dx = Math.abs(end.x - start.x);
  const dy = Math.abs(end.y - start.y);
  if (dx <= EPSILON && dy > EPSILON) {
    return 'V';
  }
  if (dy <= EPSILON && dx > EPSILON) {
    return 'H';
  }
  return null;
}

/**
 * Убирает подряд идущие одинаковые точки и лишние коллинеарные вершины.
 * Индивидуальные фаски сохраняются для оставшихся внутренних углов.
 */
export function simplifyTrace(trace: TraceElement): TraceElement {
  const points = trace.points;
  const pointCount = points.length;
  if (pointCount < 2) {
    return trace;
  }
  const kept: number[] = [];
  for (let index = 0; index < pointCount; index += 1) {
    const point = points[index];
    if (!point) {
      continue;
    }
    const lastIndex = kept[kept.length - 1];
    if (lastIndex !== undefined) {
      const lastPoint = points[lastIndex];
      if (lastPoint && samePoint(lastPoint, point)) {
        continue;
      }
    }
    kept.push(index);
    while (kept.length >= 3) {
      const firstIndex = kept[kept.length - 3];
      const middleIndex = kept[kept.length - 2];
      const lastKeptIndex = kept[kept.length - 1];
      if (
        firstIndex === undefined ||
        middleIndex === undefined ||
        lastKeptIndex === undefined
      ) {
        break;
      }
      const first = points[firstIndex];
      const middle = points[middleIndex];
      const last = points[lastKeptIndex];
      if (!first || !middle || !last) {
        break;
      }
      const cross =
        (middle.x - first.x) * (last.y - middle.y) -
        (middle.y - first.y) * (last.x - middle.x);
      if (Math.abs(cross) > EPSILON) {
        break;
      }
      kept.splice(kept.length - 2, 1);
    }
  }
  if (kept.length < 2) {
    return trace;
  }
  const unchanged =
    kept.length === pointCount &&
    kept.every((originalIndex, index) => originalIndex === index);
  if (unchanged) {
    return trace;
  }
  const newPoints = kept
    .map(originalIndex => points[originalIndex])
    .filter((point): point is Point => point !== undefined)
    .map(point => ({ x: point.x, y: point.y }));
  if (newPoints.length < 2) {
    return trace;
  }
  const simplified: TraceElement = { ...trace, points: newPoints };
  if (trace.cornerChamfers) {
    simplified.cornerChamfers = kept.slice(1, -1).map(originalIndex => {
      if (originalIndex < 1 || originalIndex > pointCount - 2) {
        return null;
      }
      return trace.cornerChamfers?.[originalIndex - 1] ?? null;
    });
  } else {
    delete simplified.cornerChamfers;
  }
  return simplified;
}

function sameTraceContent(first: TraceElement, second: TraceElement): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

function applyTraceShape(
  trace: TraceElement,
  startTarget: Point | null,
  endTarget: Point | null,
): TraceElement {
  const points = trace.points.map(point => ({ x: point.x, y: point.y }));
  const count = points.length;
  if (count < 2) {
    return trace;
  }
  const start = points[0];
  const end = points[count - 1];
  if (!start || !end) {
    return trace;
  }
  const nextStart = startTarget ?? start;
  const nextEnd = endTarget ?? end;
  const startChanged = startTarget !== null && !samePoint(start, startTarget);
  const endChanged = endTarget !== null && !samePoint(end, endTarget);
  if (!startChanged && !endChanged) {
    return trace;
  }

  if (count === 2) {
    const originalOrientation = orientationOf(start, end);
    if (originalOrientation === null) {
      return {
        ...trace,
        points: [{ ...nextStart }, { ...nextEnd }],
      };
    }
    if (
      Math.abs(nextStart.x - nextEnd.x) <= EPSILON ||
      Math.abs(nextStart.y - nextEnd.y) <= EPSILON
    ) {
      return {
        ...trace,
        points: [{ ...nextStart }, { ...nextEnd }],
      };
    }
    let corner: Point;
    if (startChanged && endChanged) {
      corner =
        originalOrientation === 'H'
          ? { x: nextEnd.x, y: nextStart.y }
          : { x: nextStart.x, y: nextEnd.y };
    } else if (startChanged) {
      corner =
        originalOrientation === 'H'
          ? { x: nextStart.x, y: nextEnd.y }
          : { x: nextEnd.x, y: nextStart.y };
    } else {
      corner =
        originalOrientation === 'H'
          ? { x: nextEnd.x, y: nextStart.y }
          : { x: nextStart.x, y: nextEnd.y };
    }
    const withCorner: TraceElement = {
      ...trace,
      points: [{ ...nextStart }, corner, { ...nextEnd }],
    };
    delete withCorner.cornerChamfers;
    return withCorner;
  }

  if (count === 3) {
    const first = points[0];
    const corner = points[1];
    const last = points[2];
    if (!first || !corner || !last) {
      return trace;
    }
    const firstOrientation = orientationOf(first, corner);
    const secondOrientation = orientationOf(corner, last);
    if (firstOrientation === 'H' && secondOrientation === 'V') {
      corner.x = nextEnd.x;
      corner.y = nextStart.y;
    } else if (firstOrientation === 'V' && secondOrientation === 'H') {
      corner.x = nextStart.x;
      corner.y = nextEnd.y;
    }
    points[0] = { ...nextStart };
    points[2] = { ...nextEnd };
    return { ...trace, points };
  }

  const firstOrientation = orientationOf(
    points[0] as Point,
    points[1] as Point,
  );
  const secondOrientation = orientationOf(
    points[1] as Point,
    points[2] as Point,
  );
  const lastIndex = count - 1;
  const cornerIndex = count - 2;
  const lastOrientation = orientationOf(
    points[cornerIndex] as Point,
    points[lastIndex] as Point,
  );
  const previousOrientation = orientationOf(
    points[cornerIndex - 1] as Point,
    points[cornerIndex] as Point,
  );
  const startLaneX = points[2]?.x ?? 0;
  const startLaneY = points[2]?.y ?? 0;
  const endLaneX = points[cornerIndex - 1]?.x ?? 0;
  const endLaneY = points[cornerIndex - 1]?.y ?? 0;

  if (startChanged) {
    const corner = points[1];
    if (corner) {
      if (firstOrientation === 'H' && secondOrientation === 'V') {
        corner.y = nextStart.y;
        corner.x = startLaneX;
      } else if (firstOrientation === 'V' && secondOrientation === 'H') {
        corner.x = nextStart.x;
        corner.y = startLaneY;
      }
    }
    points[0] = { ...nextStart };
  }

  if (endChanged) {
    const corner = points[cornerIndex];
    if (corner) {
      if (lastOrientation === 'H' && previousOrientation === 'V') {
        corner.y = nextEnd.y;
        corner.x = endLaneX;
      } else if (lastOrientation === 'V' && previousOrientation === 'H') {
        corner.x = nextEnd.x;
        corner.y = endLaneY;
      }
    }
    points[lastIndex] = { ...nextEnd };
  }

  return { ...trace, points };
}

function resolveAttachedTrace(
  trace: TraceElement,
  index: AttachmentIndex,
): TraceElement {
  let working = simplifyTrace(trace);
  let startAttachment = working.startAttachment;
  let endAttachment = working.endAttachment;
  let startTarget: Point | null = null;
  let endTarget: Point | null = null;

  if (startAttachment) {
    startTarget = resolveAttachment(index, startAttachment);
    if (!startTarget) {
      startAttachment = undefined;
    }
  }
  if (endAttachment) {
    endTarget = resolveAttachment(index, endAttachment);
    if (!endTarget) {
      endAttachment = undefined;
    }
  }

  working = applyTraceShape(working, startTarget, endTarget);
  const simplified = simplifyTrace(working);
  const result: TraceElement = { ...simplified };
  if (startAttachment) {
    result.startAttachment = startAttachment;
  } else {
    delete result.startAttachment;
  }
  if (endAttachment) {
    result.endAttachment = endAttachment;
  } else {
    delete result.endAttachment;
  }
  if (sameTraceContent(result, trace)) {
    return trace;
  }
  delete result.alignment;
  return result;
}

export function hasTraceAttachments(trace: TraceElement): boolean {
  return Boolean(trace.startAttachment || trace.endAttachment);
}

export function detachTraceAttachments(trace: TraceElement): TraceElement {
  if (!hasTraceAttachments(trace)) {
    return trace;
  }
  const detached: TraceElement = { ...trace };
  delete detached.startAttachment;
  delete detached.endAttachment;
  return detached;
}

/**
 * Синхронизирует геометрию всех привязанных трасс с текущими пинами и
 * компонентами. Не создаёт новых привязок и не разрывает линии.
 */
export function resolveAttachedTraces(
  elements: SchematicElement[],
): SchematicElement[] {
  const index = buildAttachmentIndex(elements);
  let changed = false;
  const resolved = elements.map(element => {
    if (element.kind !== 'trace' || !hasTraceAttachments(element)) {
      return element;
    }
    const next = resolveAttachedTrace(element, index);
    if (next !== element) {
      changed = true;
    }
    return next;
  });
  return changed ? resolved : elements;
}
