/**
 * @fileoverview Значения по умолчанию и проверка настроек G-code.
 */

import { createDefaultLayerVisibility } from '@/shared/lib/layers';

import type { GcodeSettings, GcodeSettingsValidation } from './types';

export const DEFAULT_GCODE_SETTINGS: Readonly<GcodeSettings> = {
  penWidthMm: 0.75,
  zOffsetMm: 0,
  penDownZMm: 0,
  penUpZMm: 2,
  drawFeedMmMin: 800,
  invertY: true,
  layers: createDefaultLayerVisibility(),
};

export function createDefaultGcodeSettings(): GcodeSettings {
  return {
    ...DEFAULT_GCODE_SETTINGS,
    layers: { ...DEFAULT_GCODE_SETTINGS.layers },
  };
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function validateGcodeSettings(
  settings: GcodeSettings,
): GcodeSettingsValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isFiniteNumber(settings.penWidthMm) || settings.penWidthMm <= 0) {
    errors.push('Ширина маркера должна быть положительным числом.');
  }
  if (!isFiniteNumber(settings.drawFeedMmMin) || settings.drawFeedMmMin <= 0) {
    errors.push('Скорость рисования должна быть положительным числом.');
  }
  for (const [label, value] of [
    ['Z-смещение', settings.zOffsetMm],
    ['Z опускания', settings.penDownZMm],
    ['Z подъёма', settings.penUpZMm],
  ] as const) {
    if (!isFiniteNumber(value)) {
      errors.push(`${label}: требуется число.`);
    }
  }
  if (
    isFiniteNumber(settings.penUpZMm) &&
    isFiniteNumber(settings.penDownZMm) &&
    settings.penUpZMm <= settings.penDownZMm
  ) {
    warnings.push(
      'Z подъёма не выше Z опускания — маркер может не отрываться от платы.',
    );
  }

  return { errors, warnings };
}
