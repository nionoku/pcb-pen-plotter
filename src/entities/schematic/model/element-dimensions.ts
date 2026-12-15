/**
 * @fileoverview Индивидуальные размеры элементов: ширина линии, окантовка пина и штрих надписи.
 */

import type {
  PinElement,
  SchematicSettings,
  TextElement,
  TraceElement,
} from './types';
import { PIN_HOLE_RATIO } from './types';

export interface PinPadGeometry {
  outerDiameterMm: number;
  holeDiameterMm: number;
  outlineWidthMm: number;
}

/** Ширина линии: индивидуальная или общая из настроек. */
export function getTraceWidthMm(
  trace: TraceElement,
  settings: SchematicSettings,
): number {
  const customWidth = trace.widthMm;
  return customWidth !== undefined &&
    Number.isFinite(customWidth) &&
    customWidth > 0
    ? customWidth
    : settings.traceWidthMm;
}

/** Толщина штриха надписи: пропорциональна её размеру относительно новой надписи. */
export function getTextStrokeWidthMm(
  text: TextElement,
  settings: SchematicSettings,
): number {
  const referenceSize = settings.textSizeMm > 0 ? settings.textSizeMm : 2;
  const size = text.sizeMm > 0 ? text.sizeMm : referenceSize;
  return settings.silkWidthMm * (size / referenceSize);
}

/** Толщина кольца пина по умолчанию при заданном внешнем диаметре. */
export function getDefaultPinOutlineWidthMm(
  settings: SchematicSettings,
): number {
  return (settings.pinDiameterMm * (1 - PIN_HOLE_RATIO)) / 2;
}

/**
 * Геометрия кольца пина. Внешний диаметр остаётся общим, а индивидуальная
 * окантовка меняет толщину кольца и диаметр отверстия.
 */
export function getPinPadGeometry(
  pin: PinElement,
  settings: SchematicSettings,
): PinPadGeometry {
  const outerDiameterMm = settings.pinDiameterMm;
  const defaultOutlineWidthMm = getDefaultPinOutlineWidthMm(settings);
  const customOutline = pin.outlineWidthMm;
  const outlineWidthMm =
    customOutline !== undefined &&
    Number.isFinite(customOutline) &&
    customOutline > 0
      ? Math.min(customOutline, outerDiameterMm / 2)
      : defaultOutlineWidthMm;
  return {
    outerDiameterMm,
    holeDiameterMm: Math.max(0, outerDiameterMm - outlineWidthMm * 2),
    outlineWidthMm,
  };
}
