/**
 * @fileoverview Значения по умолчанию для новой схемы.
 */

import { createDefaultGcodeSettings } from '@/entities/gcode/model/defaults';
import { translate } from '@/shared/lib/i18n';
import { createId } from '@/shared/lib/id';

import { SCHEMATIC_SCHEMA_VERSION } from './types';
import type { Schematic, SchematicSettings } from './types';

export const DEFAULT_SCHEMATIC_SETTINGS: Readonly<SchematicSettings> = {
  widthMm: 60,
  heightMm: 40,
  gridMm: 2.54,
  traceWidthMm: 1,
  pinDiameterMm: 1.6,
  silkWidthMm: 0.3,
  chamferMm: 0,
  textSizeMm: 2,
  snapToGrid: true,
};

export function createDefaultSchematicSettings(): SchematicSettings {
  return { ...DEFAULT_SCHEMATIC_SETTINGS };
}

export function createSchematic(name = translate('schematics.new')): Schematic {
  const now = new Date().toISOString();
  return {
    schemaVersion: SCHEMATIC_SCHEMA_VERSION,
    id: createId(),
    name,
    settings: createDefaultSchematicSettings(),
    gcode: createDefaultGcodeSettings(),
    elements: [],
    groups: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function cloneSchematic(schematic: Schematic): Schematic {
  return JSON.parse(JSON.stringify(schematic)) as Schematic;
}
