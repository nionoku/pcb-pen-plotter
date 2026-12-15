/**
 * @fileoverview Разделение SVG компонента на слои макета и шелкографии.
 */

import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import type { Element } from '@xmldom/xmldom';

import type { SchematicLayerId } from '@/shared/lib/layers';
import { LAYOUT_LAYER_CLASS, SILK_LAYER_CLASS } from '@/shared/lib/pcb-markup';

export type ComponentLayerSvg = Record<SchematicLayerId, string>;

const LAYER_CLASSES: Record<SchematicLayerId, string> = {
  layout: LAYOUT_LAYER_CLASS,
  silkscreen: SILK_LAYER_CLASS,
};
const cache = new Map<string, ComponentLayerSvg>();

function readClasses(element: Element): string[] {
  return (element.getAttribute('class') ?? '')
    .split(/\s+/)
    .filter(classToken => classToken.length > 0);
}

function pruneLayer(
  element: Element,
  targetClass: string,
  otherClass: string,
): void {
  const children = Array.from(element.childNodes);
  for (const child of children) {
    if (child.nodeType !== 1) {
      continue;
    }
    const childElement = child as Element;
    const classes = readClasses(childElement);
    if (classes.includes(otherClass) && !classes.includes(targetClass)) {
      element.removeChild(childElement);
      continue;
    }
    pruneLayer(childElement, targetClass, otherClass);
  }
}

function filterLayer(svg: string, layer: SchematicLayerId): string {
  const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const root = document.documentElement;
  if (!root) {
    return '';
  }
  const targetClass = LAYER_CLASSES[layer];
  const otherClass = layer === 'layout' ? SILK_LAYER_CLASS : LAYOUT_LAYER_CLASS;
  const rootClasses = readClasses(root);
  if (rootClasses.includes(otherClass) && !rootClasses.includes(targetClass)) {
    return '';
  }
  pruneLayer(root, targetClass, otherClass);
  return new XMLSerializer().serializeToString(root);
}

export function splitComponentSvgLayers(svg: string): ComponentLayerSvg {
  const cached = cache.get(svg);
  if (cached) {
    return cached;
  }
  const layers: ComponentLayerSvg = {
    layout: filterLayer(svg, 'layout'),
    silkscreen: filterLayer(svg, 'silkscreen'),
  };
  cache.set(svg, layers);
  return layers;
}
