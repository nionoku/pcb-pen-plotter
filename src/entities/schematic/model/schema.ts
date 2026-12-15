/**
 * @fileoverview Нормализация и проверка сохранённых схем.
 */

import { createDefaultGcodeSettings } from '@/entities/gcode/model/defaults';
import { translate } from '@/shared/lib/i18n';
import { SCHEMATIC_LAYER_IDS } from '@/shared/lib/layers';
import type { SchematicLayerVisibility } from '@/shared/lib/layers';
import { createId } from '@/shared/lib/id';
import type { Point } from '@/shared/lib/geometry';

import { createDefaultSchematicSettings } from './defaults';
import { SCHEMATIC_SCHEMA_VERSION } from './types';
import { isElementColor } from './element-colors';
import type { ElementColor } from './element-colors';
import type {
  ComponentElement,
  DotElement,
  JumperElement,
  PinElement,
  Schematic,
  SchematicElement,
  SchematicGroup,
  SchematicSettings,
  TextElement,
  TraceAlignment,
  TraceElement,
  TraceEndpointAttachment,
} from './types';

const SAFE_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function positive(value: unknown, fallback: number): number {
  return isFiniteNumber(value) && value > 0 ? value : fallback;
}

function nonNegative(value: unknown, fallback: number): number {
  return isFiniteNumber(value) && value >= 0 ? value : fallback;
}

function finite(value: unknown, fallback: number): number {
  return isFiniteNumber(value) ? value : fallback;
}

function readId(value: unknown, fallback?: string): string | null {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return fallback && SAFE_ID_PATTERN.test(fallback) ? fallback : null;
}

function readGcodeLayers(
  value: unknown,
  fallback: SchematicLayerVisibility,
): SchematicLayerVisibility {
  const layers = { ...fallback };
  if (!isRecord(value)) {
    return layers;
  }
  for (const layer of SCHEMATIC_LAYER_IDS) {
    const raw = value[layer];
    if (typeof raw === 'boolean') {
      layers[layer] = raw;
    }
  }
  return layers;
}

function readTraceAttachment(
  value: unknown,
): TraceEndpointAttachment | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  if (
    value['kind'] === 'pin' &&
    typeof value['elementId'] === 'string' &&
    value['elementId'].length > 0
  ) {
    return { kind: 'pin', elementId: value['elementId'] };
  }
  if (
    value['kind'] === 'component-pin' &&
    typeof value['componentId'] === 'string' &&
    value['componentId'].length > 0 &&
    typeof value['pinId'] === 'string' &&
    value['pinId'].length > 0
  ) {
    return {
      kind: 'component-pin',
      componentId: value['componentId'],
      pinId: value['pinId'],
    };
  }
  return undefined;
}

function readCornerChamfers(
  value: unknown,
  maxLength: number,
): Array<number | null> | undefined {
  if (!Array.isArray(value) || maxLength <= 0) {
    return undefined;
  }
  const result = value
    .slice(0, maxLength)
    .map(entry =>
      typeof entry === 'number' && Number.isFinite(entry) && entry >= 0
        ? entry
        : null,
    );
  return result.length > 0 ? result : undefined;
}

function readTraceAlignment(value: unknown): TraceAlignment | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const sourcePoints = Array.isArray(value['sourcePoints'])
    ? value['sourcePoints']
        .map(readPoint)
        .filter((point): point is Point => point !== null)
    : [];
  if (sourcePoints.length < 2) {
    return undefined;
  }
  const alignment: TraceAlignment = {
    sourcePoints,
    mirrored: value['mirrored'] === true,
  };
  const sourceCornerChamfers = readCornerChamfers(
    value['sourceCornerChamfers'],
    sourcePoints.length - 2,
  );
  if (sourceCornerChamfers) {
    alignment.sourceCornerChamfers = sourceCornerChamfers;
  }
  return alignment;
}

function readPoint(value: unknown): Point | null {
  if (
    !isRecord(value) ||
    !isFiniteNumber(value['x']) ||
    !isFiniteNumber(value['y'])
  ) {
    return null;
  }
  return { x: value['x'], y: value['y'] };
}

export function isSafeSchematicId(value: string): boolean {
  return SAFE_ID_PATTERN.test(value);
}

function readSettings(value: unknown): SchematicSettings {
  const fallback = createDefaultSchematicSettings();
  if (!isRecord(value)) {
    return fallback;
  }
  return {
    widthMm: positive(value['widthMm'], fallback.widthMm),
    heightMm: positive(value['heightMm'], fallback.heightMm),
    gridMm: positive(value['gridMm'], fallback.gridMm),
    traceWidthMm: positive(value['traceWidthMm'], fallback.traceWidthMm),
    pinDiameterMm: positive(value['pinDiameterMm'], fallback.pinDiameterMm),
    silkWidthMm: positive(value['silkWidthMm'], fallback.silkWidthMm),
    chamferMm: nonNegative(value['chamferMm'], fallback.chamferMm),
    textSizeMm: positive(value['textSizeMm'], fallback.textSizeMm),
    snapToGrid:
      typeof value['snapToGrid'] === 'boolean'
        ? value['snapToGrid']
        : fallback.snapToGrid,
  };
}

function readElementColor(value: unknown): ElementColor | undefined {
  return isElementColor(value) ? value : undefined;
}

function readGroups(value: unknown): SchematicGroup[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const groups: SchematicGroup[] = [];
  const ids = new Set<string>();
  for (const candidate of value) {
    if (!isRecord(candidate)) {
      continue;
    }
    const id = readId(candidate['id']) ?? createId();
    if (ids.has(id)) {
      continue;
    }
    ids.add(id);
    const rawName = candidate['name'];
    const name =
      typeof rawName === 'string' && rawName.trim().length > 0
        ? rawName.trim()
        : translate('editor.elementList.untitledGroup');
    const group: SchematicGroup = { id, name };
    const color = readElementColor(candidate['color']);
    if (color) {
      group.color = color;
    }
    groups.push(group);
  }
  return groups;
}

function readElementGroupId(
  value: unknown,
  groupIds: ReadonlySet<string>,
): string | undefined {
  return typeof value === 'string' && groupIds.has(value) ? value : undefined;
}

function readElements(
  value: unknown,
  settings: SchematicSettings,
  groups: readonly SchematicGroup[],
): SchematicElement[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: SchematicElement[] = [];
  const groupIds = new Set(groups.map(group => group.id));
  for (const candidate of value) {
    if (!isRecord(candidate)) {
      continue;
    }
    const id = readId(candidate['id']) ?? createId();
    const kind = candidate['kind'];
    if (kind === 'trace') {
      const points = Array.isArray(candidate['points'])
        ? candidate['points']
            .map(readPoint)
            .filter((point): point is Point => point !== null)
        : [];
      if (points.length >= 2) {
        const trace: TraceElement = { kind: 'trace', id, points };
        if (isFiniteNumber(candidate['widthMm']) && candidate['widthMm'] > 0) {
          trace.widthMm = candidate['widthMm'];
        }
        const color = readElementColor(candidate['color']);
        if (color) {
          trace.color = color;
        }
        const cornerChamfers = readCornerChamfers(
          candidate['cornerChamfers'],
          points.length - 2,
        );
        if (cornerChamfers) {
          trace.cornerChamfers = cornerChamfers;
        }
        const startAttachment = readTraceAttachment(
          candidate['startAttachment'],
        );
        if (startAttachment) {
          trace.startAttachment = startAttachment;
        }
        const endAttachment = readTraceAttachment(candidate['endAttachment']);
        if (endAttachment) {
          trace.endAttachment = endAttachment;
        }
        const alignment = readTraceAlignment(candidate['alignment']);
        if (alignment) {
          trace.alignment = alignment;
        }
        const groupId = readElementGroupId(candidate['groupId'], groupIds);
        if (groupId) {
          trace.groupId = groupId;
        }
        result.push(trace);
      }
    } else if (kind === 'pin') {
      const point = readPoint(candidate);
      if (point) {
        const pin: PinElement = { kind: 'pin', id, x: point.x, y: point.y };
        if (
          isFiniteNumber(candidate['outlineWidthMm']) &&
          candidate['outlineWidthMm'] > 0
        ) {
          pin.outlineWidthMm = candidate['outlineWidthMm'];
        }
        const color = readElementColor(candidate['color']);
        if (color) {
          pin.color = color;
        }
        const groupId = readElementGroupId(candidate['groupId'], groupIds);
        if (groupId) {
          pin.groupId = groupId;
        }
        result.push(pin);
      }
    } else if (kind === 'dot') {
      const point = readPoint(candidate);
      if (point) {
        const dot: DotElement = { kind: 'dot', id, x: point.x, y: point.y };
        const color = readElementColor(candidate['color']);
        if (color) {
          dot.color = color;
        }
        const groupId = readElementGroupId(candidate['groupId'], groupIds);
        if (groupId) {
          dot.groupId = groupId;
        }
        result.push(dot);
      }
    } else if (kind === 'text') {
      const text =
        typeof candidate['text'] === 'string' ? candidate['text'] : '';
      const x = finite(candidate['x'], Number.NaN);
      const y = finite(candidate['y'], Number.NaN);
      if (text.length > 0 && Number.isFinite(x) && Number.isFinite(y)) {
        const label: TextElement = {
          kind: 'text',
          id,
          x,
          y,
          text,
          sizeMm: positive(candidate['sizeMm'], settings.textSizeMm),
          rotationDeg: finite(candidate['rotationDeg'], 0),
        };
        const groupId = readElementGroupId(candidate['groupId'], groupIds);
        if (groupId) {
          label.groupId = groupId;
        }
        result.push(label);
      }
    } else if (kind === 'jumper') {
      const from = readPoint(candidate['from']);
      const to = readPoint(candidate['to']);
      if (from && to) {
        const jumper: JumperElement = { kind: 'jumper', id, from, to };
        const groupId = readElementGroupId(candidate['groupId'], groupIds);
        if (groupId) {
          jumper.groupId = groupId;
        }
        result.push(jumper);
      }
    } else if (kind === 'component') {
      const componentId = candidate['componentId'];
      const x = finite(candidate['x'], Number.NaN);
      const y = finite(candidate['y'], Number.NaN);
      if (
        typeof componentId === 'string' &&
        componentId.length > 0 &&
        Number.isFinite(x) &&
        Number.isFinite(y)
      ) {
        const component: ComponentElement = {
          kind: 'component',
          id,
          componentId,
          x,
          y,
          rotationDeg: finite(candidate['rotationDeg'], 0),
        };
        const groupId = readElementGroupId(candidate['groupId'], groupIds);
        if (groupId) {
          component.groupId = groupId;
        }
        result.push(component);
      }
    }
  }
  return result;
}

export function parseSchematic(
  raw: unknown,
  options: { readonly fallbackId?: string } = {},
): Schematic | null {
  if (!isRecord(raw)) {
    return null;
  }
  if (
    raw['schemaVersion'] !== undefined &&
    raw['schemaVersion'] !== SCHEMATIC_SCHEMA_VERSION
  ) {
    return null;
  }
  const id = readId(raw['id'], options.fallbackId);
  if (!id) {
    return null;
  }
  const now = new Date().toISOString();
  const settings = readSettings(raw['settings']);
  const groups = readGroups(raw['groups']);
  const gcodeRaw = raw['gcode'];
  const gcodeFallback = createDefaultGcodeSettings();
  const gcode = isRecord(gcodeRaw)
    ? {
        penWidthMm: positive(gcodeRaw['penWidthMm'], gcodeFallback.penWidthMm),
        zOffsetMm: finite(gcodeRaw['zOffsetMm'], gcodeFallback.zOffsetMm),
        penDownZMm: finite(gcodeRaw['penDownZMm'], gcodeFallback.penDownZMm),
        penUpZMm: finite(gcodeRaw['penUpZMm'], gcodeFallback.penUpZMm),
        drawFeedMmMin: positive(
          gcodeRaw['drawFeedMmMin'],
          gcodeFallback.drawFeedMmMin,
        ),
        invertY:
          typeof gcodeRaw['invertY'] === 'boolean'
            ? gcodeRaw['invertY']
            : gcodeFallback.invertY,
        layers: readGcodeLayers(gcodeRaw['layers'], gcodeFallback.layers),
      }
    : gcodeFallback;
  const createdAt =
    typeof raw['createdAt'] === 'string' &&
    !Number.isNaN(Date.parse(raw['createdAt']))
      ? raw['createdAt']
      : now;
  const updatedAt =
    typeof raw['updatedAt'] === 'string' &&
    !Number.isNaN(Date.parse(raw['updatedAt']))
      ? raw['updatedAt']
      : createdAt;
  return {
    schemaVersion: SCHEMATIC_SCHEMA_VERSION,
    id,
    name:
      typeof raw['name'] === 'string' && raw['name'].trim().length > 0
        ? raw['name']
        : translate('schematics.untitled'),
    settings,
    gcode,
    elements: readElements(raw['elements'], settings, groups),
    groups,
    createdAt,
    updatedAt,
  };
}
