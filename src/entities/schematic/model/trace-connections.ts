/**
 * @fileoverview Обнаружение и создание связей «линия — пин».
 *
 * Трасса привязывается к пину в двух случаях: её конец находится в центре
 * пина либо пин стоит на видимом прямом участке трассы. Во втором случае
 * трасса делится на две части, и обе привязываются к пину.
 */

import { projectComponentPins } from '@/entities/component/lib/pin-projection';
import { getComponent } from '@/entities/component/model/registry';
import { distance } from '@/shared/lib/geometry';
import { EPSILON } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';
import { createId } from '@/shared/lib/id';

import { resolveAttachedTraces, simplifyTrace } from './trace-attachments';
import { getTraceCornerCuts } from './trace-geometry';
import type {
  SchematicElement,
  TraceElement,
  TraceEndpointAttachment,
} from './types';

export const CONNECTION_TOLERANCE_MM = 0.01;

export interface PinTarget {
  readonly attachment: TraceEndpointAttachment;
  readonly point: Point;
}

interface VisibleSegment {
  readonly index: number;
  readonly start: Point;
  readonly end: Point;
  readonly length: number;
  readonly directionX: number;
  readonly directionY: number;
  readonly visibleStart: number;
  readonly visibleEnd: number;
}

interface SegmentLocation {
  readonly kind: 'segment';
  readonly segmentIndex: number;
  readonly along: number;
  readonly point: Point;
  readonly target: PinTarget;
}

interface VertexLocation {
  readonly kind: 'vertex';
  readonly vertexIndex: number;
  readonly target: PinTarget;
}

type InteriorLocation = SegmentLocation | VertexLocation;

interface AugmentedPoint {
  readonly point: Point;
  readonly originalIndex: number | null;
  readonly splitTarget: PinTarget | null;
}

interface SegmentSplit {
  readonly along: number;
  readonly point: Point;
  readonly target: PinTarget;
}

export function collectPinTargets(
  elements: readonly SchematicElement[],
): PinTarget[] {
  const targets: PinTarget[] = [];
  for (const element of elements) {
    if (element.kind === 'pin') {
      targets.push({
        attachment: { kind: 'pin', elementId: element.id },
        point: { x: element.x, y: element.y },
      });
      continue;
    }
    if (element.kind !== 'component') {
      continue;
    }
    const definition = getComponent(element.componentId);
    if (!definition) {
      continue;
    }
    for (const projected of projectComponentPins(definition, element)) {
      targets.push({
        attachment: {
          kind: 'component-pin',
          componentId: element.id,
          pinId: projected.pin.id,
        },
        point: { x: projected.world.x, y: projected.world.y },
      });
    }
  }
  return targets;
}

function findEndpointTarget(
  point: Point,
  targets: readonly PinTarget[],
): PinTarget | null {
  let best: PinTarget | null = null;
  let bestDistance = CONNECTION_TOLERANCE_MM;
  for (const target of targets) {
    const current = distance(point, target.point);
    if (current <= bestDistance) {
      best = target;
      bestDistance = current;
    }
  }
  return best;
}

function getVisibleSegments(
  points: readonly Point[],
  cuts: readonly number[],
): VisibleSegment[] {
  const segments: VisibleSegment[] = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    if (!start || !end) {
      continue;
    }
    const length = distance(start, end);
    if (length <= EPSILON) {
      continue;
    }
    const startCut = cuts[index] ?? 0;
    const endCut = cuts[index + 1] ?? 0;
    const visibleStart = startCut;
    const visibleEnd = length - endCut;
    if (visibleEnd <= visibleStart + EPSILON) {
      continue;
    }
    segments.push({
      index,
      start,
      end,
      length,
      directionX: (end.x - start.x) / length,
      directionY: (end.y - start.y) / length,
      visibleStart,
      visibleEnd,
    });
  }
  return segments;
}

function findInteriorLocation(
  points: readonly Point[],
  cuts: readonly number[],
  segments: readonly VisibleSegment[],
  target: PinTarget,
): InteriorLocation | null {
  let nearestVertex: number | null = null;
  let nearestVertexDistance = CONNECTION_TOLERANCE_MM;
  for (let index = 1; index < points.length - 1; index += 1) {
    if ((cuts[index] ?? 0) > EPSILON) {
      continue;
    }
    const point = points[index];
    if (!point) {
      continue;
    }
    const current = distance(point, target.point);
    if (current <= nearestVertexDistance) {
      nearestVertex = index;
      nearestVertexDistance = current;
    }
  }
  if (nearestVertex !== null) {
    return {
      kind: 'vertex',
      vertexIndex: nearestVertex,
      target,
    };
  }

  let best: InteriorLocation | null = null;
  let bestPerpendicular = CONNECTION_TOLERANCE_MM;
  for (const segment of segments) {
    const relativeX = target.point.x - segment.start.x;
    const relativeY = target.point.y - segment.start.y;
    const along =
      relativeX * segment.directionX + relativeY * segment.directionY;
    if (
      along <= segment.visibleStart + CONNECTION_TOLERANCE_MM ||
      along >= segment.visibleEnd - CONNECTION_TOLERANCE_MM
    ) {
      continue;
    }
    const projection = {
      x: segment.start.x + segment.directionX * along,
      y: segment.start.y + segment.directionY * along,
    };
    const perpendicular = distance(projection, target.point);
    if (perpendicular < bestPerpendicular) {
      bestPerpendicular = perpendicular;
      best = {
        kind: 'segment',
        segmentIndex: segment.index,
        along,
        point: projection,
        target,
      };
    }
  }
  return best;
}

/**
 * Ближайшая допустимая точка на видимых прямых участках трасс. Служит
 * целью привязки при постановке пина, чтобы пин оказался точно на осевой.
 */
export function findNearestVisibleTracePoint(
  elements: readonly SchematicElement[],
  chamferMm: number,
  raw: Point,
  thresholdMm: number,
): Point | null {
  let best: Point | null = null;
  let bestDistance = thresholdMm;
  for (const element of elements) {
    if (element.kind !== 'trace') {
      continue;
    }
    const simplified = simplifyTrace(element);
    const points = simplified.points;
    if (points.length < 2) {
      continue;
    }
    const cuts = getTraceCornerCuts(
      points,
      chamferMm,
      simplified.cornerChamfers,
    );
    for (let index = 0; index < points.length; index += 1) {
      const point = points[index];
      if (!point) {
        continue;
      }
      const isEndpoint = index === 0 || index === points.length - 1;
      if (!isEndpoint && (cuts[index] ?? 0) > EPSILON) {
        continue;
      }
      const current = distance(raw, point);
      if (current < bestDistance) {
        bestDistance = current;
        best = { x: point.x, y: point.y };
      }
    }
    for (const segment of getVisibleSegments(points, cuts)) {
      const relativeX = raw.x - segment.start.x;
      const relativeY = raw.y - segment.start.y;
      const along =
        relativeX * segment.directionX + relativeY * segment.directionY;
      if (
        along <= segment.visibleStart + CONNECTION_TOLERANCE_MM ||
        along >= segment.visibleEnd - CONNECTION_TOLERANCE_MM
      ) {
        continue;
      }
      const projection = {
        x: segment.start.x + segment.directionX * along,
        y: segment.start.y + segment.directionY * along,
      };
      const current = distance(raw, projection);
      if (current < bestDistance) {
        bestDistance = current;
        best = projection;
      }
    }
  }
  return best;
}

function withEndpointAttachments(
  trace: TraceElement,
  startAttachment: TraceEndpointAttachment | undefined,
  endAttachment: TraceEndpointAttachment | undefined,
): TraceElement {
  const result: TraceElement = { ...trace };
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
  return result;
}

/**
 * Присоединяет к трассе переданные пины: концы могут привязаться, а
 * внутренние пины делят трассу на несколько частей.
 */
export function connectTraceToTargets(
  trace: TraceElement,
  targets: readonly PinTarget[],
  chamferMm: number,
): TraceElement[] {
  const simplified = simplifyTrace(trace);
  const points = simplified.points;
  if (points.length < 2) {
    return [trace];
  }
  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  if (!firstPoint || !lastPoint) {
    return [trace];
  }
  const cuts = getTraceCornerCuts(points, chamferMm, simplified.cornerChamfers);
  const segments = getVisibleSegments(points, cuts);

  const startTarget = simplified.startAttachment
    ? null
    : findEndpointTarget(firstPoint, targets);
  const endTarget = simplified.endAttachment
    ? null
    : findEndpointTarget(lastPoint, targets);
  const startAttachment = simplified.startAttachment ?? startTarget?.attachment;
  const endAttachment = simplified.endAttachment ?? endTarget?.attachment;
  const endpointChanged =
    Boolean(startTarget && !simplified.startAttachment) ||
    Boolean(endTarget && !simplified.endAttachment);

  const interiorTargets = targets.filter(
    target =>
      distance(target.point, firstPoint) > CONNECTION_TOLERANCE_MM &&
      distance(target.point, lastPoint) > CONNECTION_TOLERANCE_MM,
  );

  const vertexTargets = new Map<number, PinTarget>();
  const segmentTargets = new Map<number, SegmentSplit[]>();
  for (const target of interiorTargets) {
    const location = findInteriorLocation(points, cuts, segments, target);
    if (!location) {
      continue;
    }
    if (location.kind === 'vertex') {
      if (!vertexTargets.has(location.vertexIndex)) {
        vertexTargets.set(location.vertexIndex, target);
      }
      continue;
    }
    const splits = segmentTargets.get(location.segmentIndex) ?? [];
    if (
      !splits.some(
        split =>
          Math.abs(split.along - location.along) <= CONNECTION_TOLERANCE_MM,
      )
    ) {
      splits.push({
        along: location.along,
        point: location.point,
        target,
      });
      segmentTargets.set(location.segmentIndex, splits);
    }
  }

  const hasInteriorConnections =
    vertexTargets.size > 0 || segmentTargets.size > 0;
  if (!hasInteriorConnections) {
    if (!endpointChanged) {
      return [trace];
    }
    return [
      withEndpointAttachments(simplified, startAttachment, endAttachment),
    ];
  }

  const augmented: AugmentedPoint[] = [];
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    if (!point) {
      continue;
    }
    augmented.push({
      point: { x: point.x, y: point.y },
      originalIndex: index,
      splitTarget: vertexTargets.get(index) ?? null,
    });
    if (index >= points.length - 1) {
      continue;
    }
    const splits = [...(segmentTargets.get(index) ?? [])].sort(
      (first, second) => first.along - second.along,
    );
    for (const split of splits) {
      augmented.push({
        point: { x: split.point.x, y: split.point.y },
        originalIndex: null,
        splitTarget: split.target,
      });
    }
  }

  if (augmented.length < 2) {
    return [trace];
  }
  const splitIndices: number[] = [];
  for (let index = 0; index < augmented.length; index += 1) {
    if (augmented[index]?.splitTarget) {
      splitIndices.push(index);
    }
  }
  if (splitIndices.length === 0) {
    if (!endpointChanged) {
      return [trace];
    }
    return [
      withEndpointAttachments(simplified, startAttachment, endAttachment),
    ];
  }

  const boundaries = [0, ...splitIndices, augmented.length - 1];
  const pieces: TraceElement[] = [];
  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const startBoundary = boundaries[index];
    const endBoundary = boundaries[index + 1];
    if (startBoundary === undefined || endBoundary === undefined) {
      continue;
    }
    const piecePoints = augmented
      .slice(startBoundary, endBoundary + 1)
      .map(entry => ({ x: entry.point.x, y: entry.point.y }));
    if (piecePoints.length < 2) {
      continue;
    }
    const piece: TraceElement = {
      kind: 'trace',
      id: index === 0 ? trace.id : createId(),
      points: piecePoints,
    };
    if (simplified.widthMm !== undefined) {
      piece.widthMm = simplified.widthMm;
    }
    if (simplified.color !== undefined) {
      piece.color = simplified.color;
    }
    if (simplified.groupId !== undefined) {
      piece.groupId = simplified.groupId;
    }
    if (simplified.cornerChamfers) {
      piece.cornerChamfers = augmented
        .slice(startBoundary + 1, endBoundary)
        .map(entry => {
          const originalIndex = entry.originalIndex;
          if (
            originalIndex === null ||
            originalIndex < 1 ||
            originalIndex > points.length - 2
          ) {
            return null;
          }
          return simplified.cornerChamfers?.[originalIndex - 1] ?? null;
        });
    }
    const pieceStartAttachment =
      startBoundary === 0
        ? startAttachment
        : augmented[startBoundary]?.splitTarget?.attachment;
    const pieceEndAttachment =
      endBoundary === augmented.length - 1
        ? endAttachment
        : augmented[endBoundary]?.splitTarget?.attachment;
    if (pieceStartAttachment) {
      piece.startAttachment = pieceStartAttachment;
    }
    if (pieceEndAttachment) {
      piece.endAttachment = pieceEndAttachment;
    }
    pieces.push(piece);
  }
  return pieces.length > 0 ? pieces : [trace];
}

/**
 * Подключает все трассы набора ко всем найденным пинам и выводам
 * компонентов. Используется для миграции существующих схем.
 */
export function connectSchematicTraces(
  elements: SchematicElement[],
  chamferMm: number,
): SchematicElement[] {
  const targets = collectPinTargets(elements);
  const connected = connectTargetsToTraces(targets, elements, chamferMm);
  return resolveAttachedTraces(connected);
}

/**
 * Подключает переданные пины ко всем трассам набора. Используется при
 * размещении нового пина или компонента, а также при миграции.
 */
export function connectTargetsToTraces(
  targets: readonly PinTarget[],
  elements: SchematicElement[],
  chamferMm: number,
): SchematicElement[] {
  if (targets.length === 0) {
    return elements;
  }
  let changed = false;
  const result: SchematicElement[] = [];
  for (const element of elements) {
    if (element.kind !== 'trace') {
      result.push(element);
      continue;
    }
    const pieces = connectTraceToTargets(element, targets, chamferMm);
    if (pieces.length !== 1 || pieces[0] !== element) {
      changed = true;
    }
    result.push(...pieces);
  }
  return changed ? result : elements;
}
