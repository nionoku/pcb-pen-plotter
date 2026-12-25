/**
 * @fileoverview Индивидуальные размеры элементов: ширина линии, окантовка пина и штрих надписи.
 */

import type {
  PinElement,
  SchematicSettings,
  TextElement,
  TraceElement,
} from './types';
import { PIN_HOLE_MAX_RATIO, PIN_HOLE_RATIO } from './types';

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
  const referenceSize = settings.textSizeMm > 0 ? settings.textSizeMm : 1.2;
  const size = text.sizeMm > 0 ? text.sizeMm : referenceSize;
  return settings.silkWidthMm * (size / referenceSize);
}

const PIN_HOLE_MAX_PRECISION = 100;

/** Максимальный диаметр отверстия в пределах точности поля настроек. */
export function getPinHoleMaxDiameterMm(pinDiameterMm: number): number {
  const outerDiameterMm = Math.max(0, pinDiameterMm);
  return (
    Math.floor(outerDiameterMm * PIN_HOLE_MAX_RATIO * PIN_HOLE_MAX_PRECISION) /
    PIN_HOLE_MAX_PRECISION
  );
}

/** Диаметр отверстия пина с ограничением допустимого диапазона. */
function getPinHoleDiameterMm(settings: SchematicSettings): number {
  const outerDiameterMm = Math.max(0, settings.pinDiameterMm);
  const configured = Number.isFinite(settings.pinHoleDiameterMm)
    ? settings.pinHoleDiameterMm
    : outerDiameterMm * PIN_HOLE_RATIO;
  return Math.min(
    Math.max(configured, 0),
    getPinHoleMaxDiameterMm(outerDiameterMm),
  );
}

/** Толщина кольца пина по умолчанию при заданных диаметрах. */
export function getDefaultPinOutlineWidthMm(
  settings: SchematicSettings,
): number {
  return Math.max(
    0,
    (settings.pinDiameterMm - getPinHoleDiameterMm(settings)) / 2,
  );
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
