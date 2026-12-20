/**
 * @fileoverview Значения по умолчанию и проверка настроек G-code.
 */

import { translate } from '@/shared/lib/i18n';
import { createDefaultLayerVisibility } from '@/shared/lib/layers';

import type { GcodeSettings, GcodeSettingsValidation } from './types';

export const DEFAULT_START_GCODE = `;--- BambuLab A1 ---
; --- Инициализация без нагрева ---
M104 S0 ; гарантированно отключаем нагрев сопла
M140 S0 ; гарантированно отключаем нагрев стола
G90     ; абсолютные координаты
M83     ; относительный режим экструдера (если используется)

; --- Парковка (Homing) ---
G28     ; парковка всех осей X, Y, Z (обязательно перед перемещениями!)`;

export const DEFAULT_END_GCODE = `; --- Завершение ---
G1 Z50 F3000        ; поднять портал
G1 X0 Y250 F6000    ; выдвинуть стол вперед
M84                 ; отключить моторы`;

export const DEFAULT_GCODE_SETTINGS: Readonly<GcodeSettings> = {
  penWidthMm: 0.75,
  zOffsetMm: 0,
  penDownZMm: 0,
  penUpZMm: 2,
  drawFeedMmMin: 800,
  travelFeedMmMin: 6000,
  doublePinCircles: true,
  invertY: true,
  startGcode: DEFAULT_START_GCODE,
  endGcode: DEFAULT_END_GCODE,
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
  if (
    !isFiniteNumber(settings.travelFeedMmMin) ||
    settings.travelFeedMmMin <= 0
  ) {
    errors.push(translate('validation.gcode.travelFeed'));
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
