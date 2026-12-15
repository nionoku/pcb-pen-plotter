/**
 * @fileoverview Генерация G-code из SVG-макета.
 */

import { formatGcode } from './gcode-writer';
import { collectPasses } from './toolpaths';
import { parseSvgArtwork } from './svg-parser';

import { validateGcodeSettings } from '../model/defaults';
import type { GcodeResult, GcodeSettings } from '../model/types';

/**
 * Полный конвейер: SVG -> разобранные фигуры -> проходы -> G-code.
 * Пустой SVG допустим: получится комментарий и команды безопасного Z.
 */
export function generateGcode(
  svg: string,
  settings: GcodeSettings,
): GcodeResult {
  const validation = validateGcodeSettings(settings);
  if (validation.errors.length > 0) {
    throw new Error(validation.errors.join(' '));
  }
  const parsed = parseSvgArtwork(svg);
  if (parsed.jobs.length === 0) {
    const formatted = formatGcode([], settings, { heightMm: parsed.heightMm });
    return {
      code: formatted.code,
      stats: formatted.stats,
      warnings: [...validation.warnings, ...parsed.warnings],
    };
  }
  const passes = collectPasses(parsed.jobs, settings.penWidthMm);
  const formatted = formatGcode(passes, settings, {
    heightMm: parsed.heightMm,
  });
  return {
    code: formatted.code,
    stats: formatted.stats,
    warnings: [...validation.warnings, ...parsed.warnings],
  };
}
