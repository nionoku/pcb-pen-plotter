/**
 * @fileoverview Отрисовка схемы в SVG. Один и тот же рендерер питает
 * предпросмотр, экспорт, OPFS-артефакт artwork.svg и генератор G-code.
 */

import { getComponent } from '@/entities/component/model/registry';
import type { ComponentDefinition } from '@/entities/component/model/types';
import {
  LAYOUT_LAYER_CLASS,
  SILK_LAYER_CLASS,
  formatSvgNumber,
  padRingMarkup,
  silkPathMarkup,
} from '@/shared/lib/pcb-markup';
import { createHersheyTextPath } from '@/shared/lib/hershey/text';
import type { Point } from '@/shared/lib/geometry';

import { PIN_HOLE_RATIO } from '../model/types';
import type {
  ComponentElement,
  JumperElement,
  PinElement,
  Schematic,
  SchematicSettings,
  TextElement,
  TraceElement,
} from '../model/types';
import {
  buildPinClipCircles,
  chamferPolyline,
  clipPolylineByCircles,
  createJumperArcPoints,
} from '../model/trace-geometry';

function pathData(points: readonly Point[], closed = false): string {
  if (points.length === 0) {
    return '';
  }
  const commands = points.map(
    (point, index) =>
      `${index === 0 ? 'M' : 'L'}${formatSvgNumber(point.x)} ${formatSvgNumber(point.y)}`,
  );
  if (closed) {
    commands.push('Z');
  }
  return commands.join(' ');
}

function traceStrokeMarkup(d: string, widthMm: number): string {
  return `<path class="${LAYOUT_LAYER_CLASS}" fill="none" stroke="currentColor" stroke-width="${formatSvgNumber(widthMm)}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
}

function renderTrace(
  trace: TraceElement,
  settings: SchematicSettings,
  clipCircles: ReturnType<typeof buildPinClipCircles>,
): string {
  const chamfered = chamferPolyline(trace.points, settings.chamferMm);
  if (chamfered.length < 2) {
    return '';
  }
  const fragments = clipPolylineByCircles(chamfered, clipCircles);
  return fragments
    .filter(fragment => fragment.length >= 2)
    .map(fragment =>
      traceStrokeMarkup(pathData(fragment), settings.traceWidthMm),
    )
    .join('\n');
}

function renderPin(pin: PinElement, settings: SchematicSettings): string {
  return padRingMarkup(
    pin.x,
    pin.y,
    settings.pinDiameterMm,
    settings.pinDiameterMm * PIN_HOLE_RATIO,
  );
}

function renderText(element: TextElement, settings: SchematicSettings): string {
  const textPath = createHersheyTextPath(
    element.text,
    element.sizeMm,
    'middle',
  );
  if (!textPath.d) {
    return '';
  }
  const rotation =
    element.rotationDeg !== 0
      ? `rotate(${formatSvgNumber(element.rotationDeg)}) `
      : '';
  const transform =
    `translate(${formatSvgNumber(element.x)} ${formatSvgNumber(element.y)}) ` +
    `${rotation}translate(0 ${formatSvgNumber(element.sizeMm / 2)})`;
  return `<path class="${SILK_LAYER_CLASS}" fill="none" stroke="currentColor" stroke-width="${formatSvgNumber(settings.silkWidthMm)}" stroke-linecap="round" stroke-linejoin="round" transform="${transform}" d="${textPath.d}"/>`;
}

function renderJumper(
  element: JumperElement,
  settings: SchematicSettings,
): string {
  const points = createJumperArcPoints(element.from, element.to);
  if (points.length < 2) {
    return '';
  }
  return silkPathMarkup(pathData(points), settings.silkWidthMm);
}

function renderComponent(element: ComponentElement): string {
  const definition: ComponentDefinition | undefined = getComponent(
    element.componentId,
  );
  if (!definition) {
    return '';
  }
  const centerX = definition.sizeMm.widthMm / 2;
  const centerY = definition.sizeMm.heightMm / 2;
  const rotation =
    element.rotationDeg !== 0
      ? ` rotate(${formatSvgNumber(element.rotationDeg)} ${formatSvgNumber(centerX)} ${formatSvgNumber(centerY)})`
      : '';
  const transform = `translate(${formatSvgNumber(element.x)} ${formatSvgNumber(element.y)})${rotation}`;
  return `<g class="pcb-component" data-component-id="${definition.id}" transform="${transform}">\n${definition.svg}\n</g>`;
}

/**
 * Внутренняя разметка SVG без корневого элемента и стилей. Используется
 * холстом редактора, который сам задаёт viewBox и масштаб.
 */
export function renderSchematicArtwork(schematic: Schematic): string {
  const { settings } = schematic;
  const pins = schematic.elements.filter(
    (element): element is PinElement => element.kind === 'pin',
  );
  const traces = schematic.elements.filter(
    (element): element is TraceElement => element.kind === 'trace',
  );
  const texts = schematic.elements.filter(
    (element): element is TextElement => element.kind === 'text',
  );
  const jumpers = schematic.elements.filter(
    (element): element is JumperElement => element.kind === 'jumper',
  );
  const components = schematic.elements.filter(
    (element): element is ComponentElement => element.kind === 'component',
  );

  const clipCircles = buildPinClipCircles(
    pins,
    settings.pinDiameterMm,
    settings.traceWidthMm,
  );
  const layoutParts = [
    ...traces.map(trace => renderTrace(trace, settings, clipCircles)),
    ...pins.map(pin => renderPin(pin, settings)),
  ].filter(Boolean);
  const silkParts = [
    ...texts.map(text => renderText(text, settings)),
    ...jumpers.map(jumper => renderJumper(jumper, settings)),
  ].filter(Boolean);
  const componentParts = components
    .map(component => renderComponent(component))
    .filter(Boolean);

  return [
    `<g id="layout">\n${layoutParts.join('\n')}\n</g>`,
    `<g id="components">\n${componentParts.join('\n')}\n</g>`,
    `<g id="silkscreen">\n${silkParts.join('\n')}\n</g>`,
  ].join('\n');
}

const EXPORT_STYLE = [
  `.${LAYOUT_LAYER_CLASS} { color: var(--pcb-layout, #b06000); }`,
  `.${SILK_LAYER_CLASS} { color: var(--pcb-silk, #202124); }`,
].join('\n');

/** Автономный SVG в миллиметрах: используется для экспорта и G-code. */
export function renderSchematicSvg(schematic: Schematic): string {
  const width = formatSvgNumber(schematic.settings.widthMm);
  const height = formatSvgNumber(schematic.settings.heightMm);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">`,
    `<style>${EXPORT_STYLE}</style>`,
    renderSchematicArtwork(schematic),
    '</svg>',
  ].join('\n');
}
