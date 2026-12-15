/**
 * @fileoverview Типы настроек и результата генерации G-code.
 */

import type { SchematicLayerVisibility } from '@/shared/lib/layers';

export interface GcodeSettings {
  penWidthMm: number;
  zOffsetMm: number;
  penDownZMm: number;
  penUpZMm: number;
  drawFeedMmMin: number;
  invertY: boolean;
  /** Какие слои схемы включать в G-code и его предпросмотр. */
  layers: SchematicLayerVisibility;
}

export interface GcodeStats {
  passes: number;
  drawLengthMm: number;
  travelLengthMm: number;
  lines: number;
  estimatedDrawSeconds: number;
}

export interface GcodeResult {
  code: string;
  stats: GcodeStats;
  warnings: string[];
}

export interface GcodeSettingsValidation {
  errors: string[];
  warnings: string[];
}
