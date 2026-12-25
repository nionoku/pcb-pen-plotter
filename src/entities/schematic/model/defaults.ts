/**
 * @fileoverview Значения по умолчанию для новой схемы.
 */

import { createDefaultGcodeSettings } from '@/entities/gcode/model/defaults';
import { translate } from '@/shared/lib/i18n';
import { createId } from '@/shared/lib/id';

import { boardSizeFromCells } from './board-dimensions';
import { SCHEMATIC_SCHEMA_VERSION } from './types';
import type { Schematic, SchematicSettings } from './types';

const DEFAULT_BOARD_WIDTH_CELLS = 50;
const DEFAULT_BOARD_HEIGHT_CELLS = 40;
const DEFAULT_GRID_MM = 1.27;

export const DEFAULT_SCHEMATIC_SETTINGS: Readonly<SchematicSettings> = {
  ...boardSizeFromCells(
    DEFAULT_BOARD_WIDTH_CELLS,
    DEFAULT_BOARD_HEIGHT_CELLS,
    DEFAULT_GRID_MM,
  ),
  gridMm: DEFAULT_GRID_MM,
  traceWidthMm: 1,
  pinDiameterMm: 1.6,
  pinHoleDiameterMm: 0.8,
  silkWidthMm: 0.3,
  chamferMm: 0,
  textSizeMm: 1.2,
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
    createdAt: now,
    updatedAt: now,
  };
}

export function cloneSchematic(schematic: Schematic): Schematic {
  return JSON.parse(JSON.stringify(schematic)) as Schematic;
}
