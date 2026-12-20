/**
 * @fileoverview Отрисовка схемы в SVG. Один и тот же рендерер питает
 * предпросмотр, экспорт, OPFS-артефакт artwork.svg и генератор G-code.
 */

import { getComponent } from '@/entities/component/model/registry';
import { splitComponentSvgLayers } from '@/entities/component/lib/layer-svg';
import { projectComponentPins } from '@/entities/component/lib/pin-projection';
import type {
  ComponentDefinition,
  ComponentPin,
} from '@/entities/component/model/types';
import { elementColorValue } from '@/entities/schematic/model/element-colors';
import {
  LAYOUT_LAYER_CLASS,
  SILK_LAYER_CLASS,
  formatSvgNumber,
  layoutDiscMarkup,
  padRingMarkup,
  silkPathMarkup,
} from '@/shared/lib/pcb-markup';
import { createHersheyTextPath } from '@/shared/lib/hershey/text';
import {
  ALL_SCHEMATIC_LAYERS_VISIBLE,
  type SchematicLayerVisibility,
} from '@/shared/lib/layers';
import { samePoint } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

import {
  getPinHoleMaxDiameterMm,
  getPinPadGeometry,
  getTextStrokeWidthMm,
  getTraceWidthMm,
} from '../model/element-dimensions';
import type {
  ComponentElement,
  DotElement,
  JumperElement,
  PinElement,
  Schematic,
  SchematicSettings,
  TextElement,
  TraceElement,
} from '../model/types';
import {
  buildTraceClipCircles,
  chamferPolyline,
  clipPolylineByCircles,
  createJumperLinePoints,
  isFreeTracePoint,
} from '../model/trace-geometry';
import type { ClipCircle, TraceConnectionPad } from '../model/trace-geometry';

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

function traceStrokeMarkup(d: string, widthMm: number, color?: string): string {
  return `<path class="${LAYOUT_LAYER_CLASS}" fill="none" stroke="${color ?? 'currentColor'}" stroke-width="${formatSvgNumber(widthMm)}" stroke-linecap="butt" stroke-linejoin="round" d="${d}"/>`;
}

function renderTrace(
  trace: TraceElement,
  settings: SchematicSettings,
  clipCircles: readonly ClipCircle[],
): string {
  const chamfered = chamferPolyline(
    trace.points,
    settings.chamferMm,
    trace.cornerChamfers,
  );
  if (chamfered.length < 2) {
    return '';
  }
  const widthMm = getTraceWidthMm(trace, settings);
  const color = elementColorValue(trace.color);
  const fragments = clipPolylineByCircles(chamfered, clipCircles);
  const parts = fragments
    .filter(fragment => fragment.length >= 2)
    .map(fragment => traceStrokeMarkup(pathData(fragment), widthMm, color));
  const first = chamfered[0];
  const last = chamfered[chamfered.length - 1];
  if (first && isFreeTracePoint(first, clipCircles)) {
    parts.push(layoutDiscMarkup(first.x, first.y, widthMm, color));
  }
  if (last && (!first || !samePoint(first, last))) {
    if (isFreeTracePoint(last, clipCircles)) {
      parts.push(layoutDiscMarkup(last.x, last.y, widthMm, color));
    }
  }
  return parts.join('\n');
}

function renderPin(pin: PinElement, settings: SchematicSettings): string {
  const geometry = getPinPadGeometry(pin, settings);
  return padRingMarkup(
    pin.x,
    pin.y,
    geometry.outerDiameterMm,
    geometry.holeDiameterMm,
    elementColorValue(pin.color),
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
  return `<path class="${SILK_LAYER_CLASS}" fill="none" stroke="currentColor" stroke-width="${formatSvgNumber(getTextStrokeWidthMm(element, settings))}" stroke-linecap="round" stroke-linejoin="round" transform="${transform}" d="${textPath.d}"/>`;
}

function renderDot(element: DotElement, settings: SchematicSettings): string {
  return layoutDiscMarkup(
    element.x,
    element.y,
    settings.traceWidthMm,
    elementColorValue(element.color),
  );
}

function renderJumper(
  element: JumperElement,
  settings: SchematicSettings,
): string {
  const points = createJumperLinePoints(element.from, element.to);
  if (points.length < 2) {
    return '';
  }
  return silkPathMarkup(pathData(points), settings.silkWidthMm);
}

function componentPinHoleDiameterMm(
  pin: ComponentPin,
  settings: SchematicSettings,
): number {
  if (pin.holeDiameterMm <= 0) {
    return 0;
  }
  return Math.min(
    Math.max(settings.pinHoleDiameterMm, 0),
    getPinHoleMaxDiameterMm(settings.pinDiameterMm),
  );
}

function componentSvgWithConfiguredPads(
  definition: ComponentDefinition,
  settings: SchematicSettings,
): string {
  let svg = definition.svg;
  const outerDiameterMm = settings.pinDiameterMm;
  for (const pin of definition.pins) {
    const holeDiameterMm = componentPinHoleDiameterMm(pin, settings);
    if (
      outerDiameterMm === pin.padDiameterMm &&
      holeDiameterMm === pin.holeDiameterMm
    ) {
      continue;
    }
    const current = padRingMarkup(
      pin.x,
      pin.y,
      pin.padDiameterMm,
      pin.holeDiameterMm,
    );
    const next = padRingMarkup(pin.x, pin.y, outerDiameterMm, holeDiameterMm);
    svg = svg.replace(current, next);
  }
  return svg;
}

function renderComponentLayer(
  element: ComponentElement,
  definition: ComponentDefinition,
  innerSvg: string,
): string {
  const centerX = definition.sizeMm.widthMm / 2;
  const centerY = definition.sizeMm.heightMm / 2;
  const rotation =
    element.rotationDeg !== 0
      ? ` rotate(${formatSvgNumber(element.rotationDeg)} ${formatSvgNumber(centerX)} ${formatSvgNumber(centerY)})`
      : '';
  const transform = `translate(${formatSvgNumber(element.x)} ${formatSvgNumber(element.y)})${rotation}`;
  return `<g class="pcb-component" data-component-id="${definition.id}" transform="${transform}">\n${innerSvg}\n</g>`;
}

function collectClipPads(schematic: Schematic): TraceConnectionPad[] {
  const pads: TraceConnectionPad[] = [];
  for (const element of schematic.elements) {
    if (element.kind === 'pin') {
      pads.push({
        x: element.x,
        y: element.y,
        holeDiameterMm: getPinPadGeometry(element, schematic.settings)
          .holeDiameterMm,
      });
    } else if (element.kind === 'component') {
      const definition = getComponent(element.componentId);
      if (!definition) {
        continue;
      }
      for (const { pin, world } of projectComponentPins(definition, element)) {
        pads.push({
          x: world.x,
          y: world.y,
          holeDiameterMm: componentPinHoleDiameterMm(pin, schematic.settings),
        });
      }
    }
  }
  return pads;
}

export interface RenderSchematicOptions {
  /** Повторить окружности отдельных пинов; используется при генерации G-code. */
  repeatPinRings?: boolean;
}

/**
 * Внутренняя разметка SVG без корневого элемента и стилей. Используется
 * холстом редактора, который сам задаёт viewBox и масштаб.
 */
export function renderSchematicArtwork(
  schematic: Schematic,
  layers: SchematicLayerVisibility = ALL_SCHEMATIC_LAYERS_VISIBLE,
  options: RenderSchematicOptions = {},
): string {
  const { settings } = schematic;
  const pins = schematic.elements.filter(
    (element): element is PinElement => element.kind === 'pin',
  );
  const dots = schematic.elements.filter(
    (element): element is DotElement => element.kind === 'dot',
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

  const clipCircles = buildTraceClipCircles(collectClipPads(schematic));
  const componentLayoutParts: string[] = [];
  const componentSilkParts: string[] = [];
  for (const component of components) {
    const definition = getComponent(component.componentId);
    if (!definition) {
      continue;
    }
    const componentLayers = splitComponentSvgLayers(
      componentSvgWithConfiguredPads(definition, settings),
    );
    componentLayoutParts.push(
      renderComponentLayer(component, definition, componentLayers.layout),
    );
    componentSilkParts.push(
      renderComponentLayer(component, definition, componentLayers.silkscreen),
    );
  }
  const pinParts = pins.map(pin => {
    const markup = renderPin(pin, settings);
    const repeatsCircle =
      options.repeatPinRings &&
      getPinPadGeometry(pin, settings).holeDiameterMm > 0;
    return repeatsCircle ? `<g data-gcode-repeat="2">${markup}</g>` : markup;
  });
  const layoutParts = [
    ...traces.map(trace => renderTrace(trace, settings, clipCircles)),
    ...pinParts,
    ...dots.map(dot => renderDot(dot, settings)),
    ...componentLayoutParts,
  ].filter(Boolean);
  const silkParts = [
    ...componentSilkParts,
    ...texts.map(text => renderText(text, settings)),
    ...jumpers.map(jumper => renderJumper(jumper, settings)),
  ].filter(Boolean);

  const groups: string[] = [];
  if (layers.layout) {
    groups.push(`<g id="layout">\n${layoutParts.join('\n')}\n</g>`);
  }
  if (layers.silkscreen) {
    groups.push(`<g id="silkscreen">\n${silkParts.join('\n')}\n</g>`);
  }
  return groups.join('\n');
}

const EXPORT_STYLE = [
  `.${LAYOUT_LAYER_CLASS} { color: var(--pcb-layout, #b06000); }`,
  `.${SILK_LAYER_CLASS} { color: var(--pcb-silk, #202124); }`,
].join('\n');

/** Автономный SVG в миллиметрах: используется для экспорта и G-code. */
export function renderSchematicSvg(
  schematic: Schematic,
  layers: SchematicLayerVisibility = ALL_SCHEMATIC_LAYERS_VISIBLE,
  options: RenderSchematicOptions = {},
): string {
  const width = formatSvgNumber(schematic.settings.widthMm);
  const height = formatSvgNumber(schematic.settings.heightMm);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">`,
    `<style>${EXPORT_STYLE}</style>`,
    renderSchematicArtwork(schematic, layers, options),
    '</svg>',
  ].join('\n');
}
