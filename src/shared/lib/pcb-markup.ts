/**
 * @fileoverview Генераторы SVG-разметки для элементов макета.
 *
 * Цвета задаются классами слоёв; штриховые фигуры всегда имеют
 * fill="none" stroke="currentColor", заливки — fill="currentColor"
 * stroke="none". Это позволяет преобразователю SVG → G-code различать
 * штрихи и заливки без вычисления CSS.
 */

import { MM_PRECISION, roundNumber } from '@/shared/lib/geometry';
import { createHersheyTextPath } from '@/shared/lib/hershey/text';
import type { TextAnchor } from '@/shared/lib/hershey/text';

export const LAYOUT_LAYER_CLASS = 'pcb-layer-layout';
export const SILK_LAYER_CLASS = 'pcb-layer-silk';

export function formatSvgNumber(value: number): string {
  return String(roundNumber(value, MM_PRECISION));
}

function attributes(
  values: Record<string, string | number | undefined>,
): string {
  return Object.entries(values)
    .filter(
      (entry): entry is [string, string | number] => entry[1] !== undefined,
    )
    .map(
      ([name, value]) =>
        `${name}="${typeof value === 'number' ? formatSvgNumber(value) : value}"`,
    )
    .join(' ');
}

function strokeCircle(
  cx: number,
  cy: number,
  radius: number,
  strokeWidth: number,
  color?: string,
): string {
  return `<circle ${attributes({
    class: LAYOUT_LAYER_CLASS,
    cx,
    cy,
    r: radius,
    fill: 'none',
    stroke: color ?? 'currentColor',
    'stroke-width': strokeWidth,
  })}/>`;
}

/** Сплошной диск слоя макета — закруглённый торец или площадка без отверстия. */
export function layoutDiscMarkup(
  cx: number,
  cy: number,
  diameterMm: number,
  color?: string,
): string {
  if (!(diameterMm > 0)) {
    throw new RangeError('Диаметр диска должен быть положительным.');
  }
  return `<circle ${attributes({
    class: LAYOUT_LAYER_CLASS,
    cx,
    cy,
    r: diameterMm / 2,
    fill: color ?? 'currentColor',
    stroke: 'none',
  })}/>`;
}

/** Контактная площадка-кольцо: внешний диаметр и диаметр отверстия в мм. */
export function padRingMarkup(
  cx: number,
  cy: number,
  outerDiameterMm: number,
  holeDiameterMm: number,
  color?: string,
): string {
  if (!(outerDiameterMm > 0)) {
    throw new RangeError('Диаметр площадки должен быть положительным.');
  }
  if (holeDiameterMm <= 0) {
    return layoutDiscMarkup(cx, cy, outerDiameterMm, color);
  }
  if (holeDiameterMm >= outerDiameterMm) {
    throw new RangeError('Отверстие должно быть меньше диаметра площадки.');
  }
  const ringWidth = (outerDiameterMm - holeDiameterMm) / 2;
  const centerlineRadius = (outerDiameterMm + holeDiameterMm) / 4;
  return strokeCircle(cx, cy, centerlineRadius, ringWidth, color);
}

export function silkRectMarkup(
  x: number,
  y: number,
  width: number,
  height: number,
  strokeWidthMm: number,
  radiusMm = 0,
): string {
  return `<rect ${attributes({
    class: SILK_LAYER_CLASS,
    x,
    y,
    width,
    height,
    rx: radiusMm > 0 ? radiusMm : undefined,
    ry: radiusMm > 0 ? radiusMm : undefined,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': strokeWidthMm,
  })}/>`;
}

export function silkCircleMarkup(
  cx: number,
  cy: number,
  radiusMm: number,
  strokeWidthMm: number,
): string {
  return `<circle ${attributes({
    class: SILK_LAYER_CLASS,
    cx,
    cy,
    r: radiusMm,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': strokeWidthMm,
  })}/>`;
}

export function silkLineMarkup(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  strokeWidthMm: number,
): string {
  return `<line ${attributes({
    class: SILK_LAYER_CLASS,
    x1,
    y1,
    x2,
    y2,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': strokeWidthMm,
  })}/>`;
}

export function silkPathMarkup(d: string, strokeWidthMm: number): string {
  return `<path ${attributes({
    class: SILK_LAYER_CLASS,
    d,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': strokeWidthMm,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  })}/>`;
}

export function silkDotMarkup(
  cx: number,
  cy: number,
  radiusMm: number,
): string {
  return `<circle ${attributes({
    class: SILK_LAYER_CLASS,
    cx,
    cy,
    r: radiusMm,
    fill: 'currentColor',
    stroke: 'none',
  })}/>`;
}

export interface SilkTextOptions {
  x: number;
  y: number;
  sizeMm: number;
  anchor?: TextAnchor;
  strokeWidthMm?: number;
  rotationDeg?: number;
}

/** Надпись шелкографией. x/y — центр по вертикали (габарит прописной буквы). */
export function silkTextMarkup(text: string, options: SilkTextOptions): string {
  const path = createHersheyTextPath(
    text,
    options.sizeMm,
    options.anchor ?? 'middle',
  );
  if (!path.d) {
    return '';
  }
  const rotation = options.rotationDeg ?? 0;
  const transform =
    `translate(${formatSvgNumber(options.x)} ${formatSvgNumber(options.y)}) ` +
    (rotation !== 0 ? `rotate(${formatSvgNumber(rotation)}) ` : '') +
    `translate(0 ${formatSvgNumber(options.sizeMm / 2)})`;
  return `<path ${attributes({
    class: SILK_LAYER_CLASS,
    d: path.d,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': options.strokeWidthMm ?? 0.2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    transform,
  })}/>`;
}
