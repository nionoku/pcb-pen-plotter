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
  /** Скорость холостых перемещений без рисования. */
  travelFeedMmMin: number;
  /** Рисовать окружность отдельного пина дважды без подъёма маркера. */
  doublePinCircles: boolean;
  invertY: boolean;
  /** Стартовый блок, который добавляется перед основными перемещениями. */
  startGcode: string;
  /** Конечный блок, который добавляется после основных перемещений. */
  endGcode: string;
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
