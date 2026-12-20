/**
 * @fileoverview Скачивание SVG и G-code схемы.
 */

import { generateGcode } from '@/entities/gcode/lib/generate-gcode';
import { renderSchematicSvg } from '@/entities/schematic/lib/render-schematic';
import type { Schematic } from '@/entities/schematic/model/types';
import { downloadTextFile, sanitizeFileName } from '@/shared/lib/download';

export function downloadSchematicSvg(schematic: Schematic): void {
  const svg = renderSchematicSvg(schematic);
  const name = sanitizeFileName(schematic.name);
  downloadTextFile(`${name}.svg`, svg, 'image/svg+xml');
}

export function downloadGcode(fileName: string, code: string): void {
  downloadTextFile(`${sanitizeFileName(fileName)}.gcode`, code, 'text/plain');
}

export function buildSchematicGcode(schematic: Schematic): string {
  return generateGcode(
    renderSchematicSvg(schematic, schematic.gcode.layers, {
      repeatPinRings: schematic.gcode.doublePinCircles,
    }),
    schematic.gcode,
  ).code;
}
