/**
 * @fileoverview Однолинейный шрифт Hershey: раскладка строки и SVG-путь.
 *
 * Данные шрифта — общедоступные Hershey Fonts (латиница futural, кириллица
 * из набора Hershey Cyrillic), нормализованные под высоту прописной буквы.
 * В исходных данных ось Y направлена вверх, базовая линия имеет Y = 0.
 */

import fontsJson from './glyphs.json';
import { MM_PRECISION, roundNumber } from '@/shared/lib/geometry';

export type TextAnchor = 'start' | 'middle' | 'end';

interface HersheyGlyph {
  a: number;
  s: number[][][];
}

interface HersheyFonts {
  latin: Record<string, HersheyGlyph>;
  cyrillic: Record<string, HersheyGlyph>;
}

const fonts = fontsJson as unknown as HersheyFonts;

const SPACE_ADVANCE = 0.762;
const FALLBACK_CHAR = '?';

export interface HersheyTextLayout {
  /** Строки в единицах em: X от начала строки, Y вверх от базовой линии. */
  strokes: { x: number; y: number }[][];
  advanceWidth: number;
  inkMinX: number;
  inkMaxX: number;
  inkMinY: number;
  inkMaxY: number;
  hasInk: boolean;
}

function findGlyph(char: string): HersheyGlyph | null {
  const codePoint = char.codePointAt(0) ?? 0;
  const primary = codePoint >= 0x400 ? fonts.cyrillic : fonts.latin;
  const secondary = codePoint >= 0x400 ? fonts.latin : fonts.cyrillic;
  return primary[char] ?? secondary[char] ?? null;
}

export function layoutHersheyText(text: string): HersheyTextLayout {
  let cursor = 0;
  const strokes: { x: number; y: number }[][] = [];
  for (const char of Array.from(text)) {
    if (char === ' ') {
      cursor += SPACE_ADVANCE;
      continue;
    }
    if (char === '\n' || char === '\r' || char === '\t') {
      cursor += SPACE_ADVANCE;
      continue;
    }
    const glyph = findGlyph(char) ?? fonts.latin[FALLBACK_CHAR] ?? null;
    if (!glyph) {
      continue;
    }
    for (const stroke of glyph.s) {
      strokes.push(stroke.map(([x, y]) => ({ x: cursor + x, y })));
    }
    cursor += glyph.a;
  }

  let inkMinX = 0;
  let inkMaxX = 0;
  let inkMinY = 0;
  let inkMaxY = 0;
  let hasInk = false;
  for (const stroke of strokes) {
    for (const point of stroke) {
      if (!hasInk) {
        inkMinX = point.x;
        inkMaxX = point.x;
        inkMinY = point.y;
        inkMaxY = point.y;
        hasInk = true;
      } else {
        inkMinX = Math.min(inkMinX, point.x);
        inkMaxX = Math.max(inkMaxX, point.x);
        inkMinY = Math.min(inkMinY, point.y);
        inkMaxY = Math.max(inkMaxY, point.y);
      }
    }
  }

  return {
    strokes,
    advanceWidth: cursor,
    inkMinX,
    inkMaxX,
    inkMinY,
    inkMaxY,
    hasInk,
  };
}

export interface HersheyPathResult {
  /** SVG-атрибут d. Координаты: базовая линия Y = 0, Y растёт вниз. */
  d: string;
  widthMm: number;
  heightMm: number;
  advanceWidthMm: number;
}

export function createHersheyTextPath(
  text: string,
  sizeMm: number,
  anchor: TextAnchor = 'start',
): HersheyPathResult {
  const layout = layoutHersheyText(text);
  const size = Number.isFinite(sizeMm) && sizeMm > 0 ? sizeMm : 1;
  let shiftX = 0;
  if (anchor === 'middle') {
    shiftX = -(layout.inkMinX + layout.inkMaxX) / 2;
  } else if (anchor === 'end') {
    shiftX = -layout.inkMaxX;
  }
  const parts: string[] = [];
  for (const stroke of layout.strokes) {
    const commands = stroke.map((point, index) => {
      const x = roundNumber((point.x + shiftX) * size, MM_PRECISION);
      const y = roundNumber(-point.y * size, MM_PRECISION);
      return `${index === 0 ? 'M' : 'L'}${x} ${y}`;
    });
    if (commands.length > 0) {
      parts.push(commands.join(' '));
    }
  }
  return {
    d: parts.join(' '),
    widthMm: layout.hasInk ? (layout.inkMaxX - layout.inkMinX) * size : 0,
    heightMm: size,
    advanceWidthMm: layout.advanceWidth * size,
  };
}

export interface HersheyInkBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** Габариты надписи относительно её центра (anchor middle, базовой линии). */
export function measureHersheyInk(
  text: string,
  sizeMm: number,
): HersheyInkBounds {
  const layout = layoutHersheyText(text);
  const size = Number.isFinite(sizeMm) && sizeMm > 0 ? sizeMm : 1;
  if (!layout.hasInk) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  }
  return {
    minX: (layout.inkMinX - (layout.inkMinX + layout.inkMaxX) / 2) * size,
    maxX: (layout.inkMaxX - (layout.inkMinX + layout.inkMaxX) / 2) * size,
    minY: -layout.inkMaxY * size,
    maxY: -layout.inkMinY * size,
  };
}
