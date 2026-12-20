/**
 * @fileoverview Форматирование проходов в G-code.
 */

import { translate } from '@/shared/lib/i18n';
import { distance, MM_PRECISION, roundNumber } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

import { validateGcodeSettings } from '../model/defaults';
import type { GcodeSettings, GcodeStats } from '../model/types';
import type { ToolpathPass } from './toolpaths';

export class GcodeGenerationError extends Error {
  override name = 'GcodeGenerationError';
}

function formatCoordinate(value: number): string {
  const rounded = roundNumber(value, MM_PRECISION);
  const fixed = rounded.toFixed(MM_PRECISION);
  return fixed === '-0.00' ? '0.00' : fixed;
}

function formatFeed(value: number): string {
  return String(roundNumber(value, 1));
}

export interface FormatGcodeOptions {
  readonly heightMm: number | null;
}

export interface FormattedGcode {
  code: string;
  stats: GcodeStats;
}

function boundsCheck(pass: ToolpathPass): Point[] {
  const points = pass.points.map(point => ({ x: point.x, y: point.y }));
  if (pass.closed) {
    const first = points[0];
    const last = points[points.length - 1];
    if (first && last && distance(first, last) > 0) {
      points.push({ x: first.x, y: first.y });
    }
  }
  return points;
}

function codeBlockLines(value: string): string[] {
  const normalized = value.replace(/\r\n?/g, '\n').trim();
  return normalized.length > 0 ? normalized.split('\n') : [];
}

export function formatGcode(
  passes: readonly ToolpathPass[],
  settings: GcodeSettings,
  options: FormatGcodeOptions,
): FormattedGcode {
  const validation = validateGcodeSettings(settings);
  if (validation.errors.length > 0) {
    throw new GcodeGenerationError(validation.errors.join(' '));
  }
  const heightMm = options.heightMm;
  if (settings.invertY && (heightMm === null || !Number.isFinite(heightMm))) {
    throw new GcodeGenerationError(translate('errors.gcodeYHeight'));
  }
  const machineY = (y: number): number =>
    settings.invertY ? (heightMm ?? 0) - y : y;
  const zUp = settings.penUpZMm + settings.zOffsetMm;
  const zDown = settings.penDownZMm + settings.zOffsetMm;

  const lines: string[] = [
    '; PCB Pen Plotter',
    `; pen=${formatCoordinate(settings.penWidthMm)} mm, z-offset=${formatCoordinate(settings.zOffsetMm)} mm, draw=${formatFeed(settings.drawFeedMmMin)} mm/min, travel=${formatFeed(settings.travelFeedMmMin)} mm/min`,
    ...codeBlockLines(settings.startGcode),
    'G21',
    'G90',
    'G17',
    `G0 Z${formatCoordinate(zUp)} F${formatFeed(settings.travelFeedMmMin)}`,
  ];

  let drawLength = 0;
  let travelLength = 0;
  let previousEnd: Point | null = null;
  let emittedPasses = 0;

  for (const pass of passes) {
    const points = boundsCheck(pass);
    if (points.length < 2) {
      continue;
    }
    const first = points[0] as Point;
    const start = { x: first.x, y: machineY(first.y) };
    travelLength += previousEnd
      ? distance(previousEnd, start)
      : distance({ x: 0, y: 0 }, start);
    lines.push(
      `G0 X${formatCoordinate(start.x)} Y${formatCoordinate(start.y)} F${formatFeed(settings.travelFeedMmMin)}`,
    );
    lines.push(
      `G1 Z${formatCoordinate(zDown)} F${formatFeed(settings.drawFeedMmMin)}`,
    );
    let lastEmitted = start;
    const repeatCount = pass.closed
      ? Math.max(1, Math.trunc(pass.repeat ?? 1))
      : 1;
    for (let repeat = 0; repeat < repeatCount; repeat += 1) {
      for (let index = 1; index < points.length; index += 1) {
        const point = points[index] as Point;
        const target = { x: point.x, y: machineY(point.y) };
        lines.push(
          `G1 X${formatCoordinate(target.x)} Y${formatCoordinate(target.y)}`,
        );
        drawLength += distance(lastEmitted, target);
        lastEmitted = target;
      }
    }
    lines.push(
      `G0 Z${formatCoordinate(zUp)} F${formatFeed(settings.travelFeedMmMin)}`,
    );
    previousEnd = lastEmitted;
    emittedPasses += repeatCount;
  }

  if (emittedPasses === 0) {
    lines.push(translate('errors.gcodeNoElements'));
  }

  const endLines = codeBlockLines(settings.endGcode);
  if (endLines.length > 0) {
    lines.push(...endLines);
  }

  const code = `${lines.join('\n')}\n`;
  return {
    code,
    stats: {
      passes: emittedPasses,
      drawLengthMm: roundNumber(drawLength, MM_PRECISION),
      travelLengthMm: roundNumber(travelLength, MM_PRECISION),
      lines: lines.length,
      estimatedDrawSeconds: roundNumber(
        (drawLength / settings.drawFeedMmMin) * 60,
        1,
      ),
    },
  };
}
