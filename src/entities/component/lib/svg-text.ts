/**
 * @fileoverview Преобразование текстовых элементов компонента в пути Hershey.
 *
 * JSON-файлы библиотеки могут хранить подписи как обычные `<text>`, чтобы их
 * было удобно читать и редактировать. Для единой геометрии с SVG и G-code
 * реестр заменяет такие элементы однолинейными путями при загрузке.
 */

import { silkTextMarkup } from '@/shared/lib/pcb-markup';
import type { TextAnchor } from '@/shared/lib/hershey/text';

const UNSUPPORTED_TEXT_ATTRIBUTES = new Set([
  'transform',
  'dx',
  'dy',
  'rotate',
  'textlength',
  'lengthadjust',
  'dominant-baseline',
  'alignment-baseline',
  'baseline-shift',
]);

function fail(origin: string, message: string): never {
  throw new Error(`${origin}: ${message}`);
}

function readNumber(
  attributes: Map<string, string>,
  name: string,
  origin: string,
): number {
  const raw = attributes.get(name);
  if (raw === undefined) {
    fail(origin, `у элемента <text> нет обязательного атрибута «${name}».`);
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    fail(origin, `атрибут «${name}» элемента <text> должен быть числом.`);
  }
  return value;
}

function readTextAnchor(
  attributes: Map<string, string>,
  origin: string,
): TextAnchor {
  const raw = attributes.get('text-anchor');
  if (raw === undefined) {
    return 'start';
  }
  if (raw === 'start' || raw === 'middle' || raw === 'end') {
    return raw;
  }
  fail(origin, 'атрибут text-anchor должен быть start, middle или end.');
}

function decodeXmlEntities(text: string): string {
  return text.replace(
    /&(?:#x([0-9a-f]+)|#([0-9]+)|([a-z]+));/gi,
    (
      match,
      hex: string | undefined,
      decimal: string | undefined,
      name: string | undefined,
    ) => {
      if (hex !== undefined) {
        return String.fromCodePoint(Number.parseInt(hex, 16));
      }
      if (decimal !== undefined) {
        return String.fromCodePoint(Number.parseInt(decimal, 10));
      }
      switch (name) {
        case 'amp':
          return '&';
        case 'lt':
          return '<';
        case 'gt':
          return '>';
        case 'quot':
          return '"';
        case 'apos':
          return "'";
        default:
          return match;
      }
    },
  );
}

function readAttributes(source: string, origin: string): Map<string, string> {
  const attributes = new Map<string, string>();
  const pattern =
    /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    const name = match[1];
    if (!name) {
      continue;
    }
    attributes.set(name, match[2] ?? match[3] ?? match[4] ?? '');
  }
  for (const name of attributes.keys()) {
    if (UNSUPPORTED_TEXT_ATTRIBUTES.has(name.toLowerCase())) {
      fail(origin, `атрибут «${name}» элемента <text> не поддерживается.`);
    }
  }
  return attributes;
}

/**
 * Заменяет простые `<text>` компонента на пути Hershey.
 * Координата `y` в тексте — базовая линия, как в SVG.
 */
export function materializeTextElements(
  svg: string,
  origin = 'component',
): string {
  const converted = svg.replace(
    /<text\b([^>]*)>([\s\S]*?)<\/text>/g,
    (_element: string, rawAttributes: string, rawContent: string) => {
      const attributes = readAttributes(rawAttributes, origin);
      const x = readNumber(attributes, 'x', origin);
      const baselineY = readNumber(attributes, 'y', origin);
      const sizeMm = readNumber(attributes, 'font-size', origin);
      if (sizeMm <= 0) {
        fail(
          origin,
          'атрибут font-size элемента <text> должен быть положительным.',
        );
      }
      const strokeWidthRaw = attributes.get('stroke-width');
      const strokeWidthMm =
        strokeWidthRaw === undefined ? 0.2 : Number(strokeWidthRaw);
      if (!Number.isFinite(strokeWidthMm) || strokeWidthMm <= 0) {
        fail(
          origin,
          'атрибут stroke-width элемента <text> должен быть положительным числом.',
        );
      }
      if (rawContent.includes('<')) {
        fail(origin, 'вложенная разметка внутри <text> не поддерживается.');
      }
      const content = decodeXmlEntities(rawContent).trim();
      if (!content) {
        return '';
      }
      return silkTextMarkup(content, {
        x,
        y: baselineY - sizeMm / 2,
        sizeMm,
        anchor: readTextAnchor(attributes, origin),
        strokeWidthMm,
      });
    },
  );
  if (/<text\b/i.test(converted)) {
    fail(
      origin,
      'элемент <text> должен быть парным и без вложенных элементов.',
    );
  }
  return converted;
}
