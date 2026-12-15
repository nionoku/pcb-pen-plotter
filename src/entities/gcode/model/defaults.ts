/**
 * @fileoverview Значения по умолчанию и проверка настроек G-code.
 */

import { translate } from '@/shared/lib/i18n';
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
    errors.push(translate('validation.gcode.penWidth'));
  }
  if (!isFiniteNumber(settings.drawFeedMmMin) || settings.drawFeedMmMin <= 0) {
    errors.push(translate('validation.gcode.feed'));
  }
  for (const [label, value] of [
    [translate('validation.gcode.zOffset'), settings.zOffsetMm],
    [translate('validation.gcode.penDown'), settings.penDownZMm],
    [translate('validation.gcode.penUp'), settings.penUpZMm],
  ] as const) {
    if (!isFiniteNumber(value)) {
      errors.push(translate('validation.gcode.numberRequired', { label }));
    }
  }
  if (
    isFiniteNumber(settings.penUpZMm) &&
    isFiniteNumber(settings.penDownZMm) &&
    settings.penUpZMm <= settings.penDownZMm
  ) {
    warnings.push(translate('validation.gcode.zUpWarning'));
  }

  return { errors, warnings };
}
