/**
 * @fileoverview Типы настроек и результата генерации G-code.
 */

export interface GcodeSettings {
  penWidthMm: number;
  zOffsetMm: number;
  penDownZMm: number;
  penUpZMm: number;
  drawFeedMmMin: number;
  invertY: boolean;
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
