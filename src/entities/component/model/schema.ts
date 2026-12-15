/**
 * @fileoverview Разбор и проверка JSON-описания библиотечного компонента.
 */

import { materializeTextElements } from '../lib/svg-text';

import {
  COMPONENT_CATEGORY_LABELS,
  type ComponentCategory,
  type ComponentDefinition,
  type ComponentPin,
  type ComponentSize,
  type ComponentSource,
} from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(origin: string, message: string): never {
  throw new Error(`${origin}: ${message}`);
}

function readRecord(
  value: unknown,
  origin: string,
  field: string,
): Record<string, unknown> {
  if (!isRecord(value)) {
    fail(origin, `поле «${field}» должно быть объектом.`);
  }
  return value;
}

function readString(
  record: Record<string, unknown>,
  field: string,
  origin: string,
): string {
  const value = record[field];
  if (typeof value !== 'string' || value.trim().length === 0) {
    fail(origin, `поле «${field}» должно быть непустой строкой.`);
  }
  return value;
}

function readFiniteNumber(
  record: Record<string, unknown>,
  field: string,
  origin: string,
): number {
  const value = record[field];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    fail(origin, `поле «${field}» должно быть конечным числом.`);
  }
  return value;
}

function readSize(
  record: Record<string, unknown>,
  origin: string,
): ComponentSize {
  const size = readRecord(record['sizeMm'], origin, 'sizeMm');
  const widthMm = readFiniteNumber(size, 'widthMm', origin);
  const heightMm = readFiniteNumber(size, 'heightMm', origin);
  if (widthMm <= 0 || heightMm <= 0) {
    fail(origin, 'габариты компонента должны быть положительными.');
  }
  return { widthMm, heightMm };
}

function readCategory(
  record: Record<string, unknown>,
  origin: string,
): ComponentCategory {
  const value = record['category'];
  if (
    typeof value !== 'string' ||
    !Object.prototype.hasOwnProperty.call(COMPONENT_CATEGORY_LABELS, value)
  ) {
    fail(
      origin,
      `неизвестная категория «${String(value)}»; допустимы: ${Object.keys(COMPONENT_CATEGORY_LABELS).join(', ')}.`,
    );
  }
  return value as ComponentCategory;
}

function readSource(
  record: Record<string, unknown>,
  origin: string,
): ComponentSource {
  const source = readRecord(record['source'], origin, 'source');
  const title = readString(source, 'title', origin);
  const url = readString(source, 'url', origin);
  if (!/^https?:\/\//.test(url)) {
    fail(origin, 'поле source.url должно быть ссылкой http(s).');
  }
  return { title, url };
}

function readTags(
  record: Record<string, unknown>,
  origin: string,
): string[] | undefined {
  const value = record['tags'];
  if (value === undefined) {
    return undefined;
  }
  if (!Array.isArray(value)) {
    fail(origin, 'поле «tags» должно быть массивом строк.');
  }
  const tags: string[] = [];
  for (const tag of value) {
    if (typeof tag !== 'string') {
      fail(origin, 'поле «tags» должно быть массивом строк.');
    }
    tags.push(tag);
  }
  return tags;
}

function readPin(
  value: unknown,
  origin: string,
  pinIndex: number,
  size: ComponentSize,
): ComponentPin {
  const context = `${origin} (pins[${pinIndex}])`;
  const pin = readRecord(value, context, 'pin');
  const id = readString(pin, 'id', context);
  const x = readFiniteNumber(pin, 'x', context);
  const y = readFiniteNumber(pin, 'y', context);
  const padDiameterMm = readFiniteNumber(pin, 'padDiameterMm', context);
  const holeDiameterMm = readFiniteNumber(pin, 'holeDiameterMm', context);
  if (padDiameterMm <= 0) {
    fail(context, 'диаметр площадки должен быть положительным.');
  }
  if (holeDiameterMm < 0) {
    fail(context, 'диаметр отверстия не может быть отрицательным.');
  }
  if (holeDiameterMm >= padDiameterMm) {
    fail(context, 'диаметр отверстия должен быть меньше диаметра площадки.');
  }
  if (x < 0 || y < 0 || x > size.widthMm || y > size.heightMm) {
    fail(context, 'центр площадки выходит за габариты компонента.');
  }
  return { id, x, y, padDiameterMm, holeDiameterMm };
}

/**
 * Проверяет сырое JSON-значение и возвращает типизированное описание.
 */
export function parseComponentDefinition(
  value: unknown,
  origin = 'component',
): ComponentDefinition {
  const record = readRecord(value, origin, 'component');
  const id = readString(record, 'id', origin);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    fail(origin, 'поле «id» должно быть kebab-case идентификатором.');
  }
  const name = readString(record, 'name', origin);
  const category = readCategory(record, origin);
  const description = readString(record, 'description', origin);
  const sizeMm = readSize(record, origin);
  const svg = materializeTextElements(
    readString(record, 'svg', origin),
    origin,
  );
  const pinsValue = record['pins'];
  if (!Array.isArray(pinsValue) || pinsValue.length === 0) {
    fail(origin, 'поле «pins» должно быть непустым массивом.');
  }
  const pins: ComponentPin[] = [];
  const pinIds = new Set<string>();
  for (let index = 0; index < pinsValue.length; index += 1) {
    const pin = readPin(pinsValue[index], origin, index, sizeMm);
    if (pinIds.has(pin.id)) {
      fail(origin, `идентификатор вывода «${pin.id}» повторяется.`);
    }
    pinIds.add(pin.id);
    pins.push(pin);
  }
  const source = readSource(record, origin);
  const tags = readTags(record, origin);
  return {
    id,
    name,
    category,
    description,
    sizeMm,
    svg,
    pins,
    source,
    ...(tags ? { tags } : {}),
  };
}
