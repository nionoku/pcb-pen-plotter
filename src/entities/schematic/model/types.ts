/**
 * @fileoverview Модель схемы печатной платы.
 */

import type { GcodeSettings } from '@/entities/gcode/model/types';
import type { ElementColor } from './element-colors';
import type { Point } from '@/shared/lib/geometry';

export type { Point };

export type TraceEndpointAttachment =
  | { kind: 'pin'; elementId: string }
  | { kind: 'component-pin'; componentId: string; pinId: string };

/** Данные для повторного выравнивания трассы в зеркальном варианте. */
export interface TraceAlignment {
  /** Исходная ломаная до первого выравнивания. */
  sourcePoints: Point[];
  sourceCornerChamfers?: Array<number | null>;
  /** Текущий вариант: обычный или зеркальный. */
  mirrored: boolean;
}

export interface TraceElement {
  kind: 'trace';
  id: string;
  points: Point[];
  /**
   * Индивидуальные фаски внутренних углов. Индекс i соответствует вершине
   * points[i + 1]; null или отсутствие элемента — общая настройка chamferMm.
   */
  cornerChamfers?: Array<number | null>;
  /**
   * Привязка конца линии к центру пина. Пока привязка есть, конец всегда
   * находится в центре пина, а выровненная линия сохраняет H/V.
   */
  startAttachment?: TraceEndpointAttachment;
  endAttachment?: TraceEndpointAttachment;
  /** Индивидуальная ширина линии; если не задана — из настроек схемы. */
  widthMm?: number;
  /** Индивидуальный цвет линии; если не задан — цвет группы или слоя. */
  color?: ElementColor;
  /** Группа линии; если не задана — элемент вне группы. */
  groupId?: string;
  /** Состояние для переключения обычного и зеркального выравнивания. */
  alignment?: TraceAlignment;
}

export interface PinElement {
  kind: 'pin';
  id: string;
  x: number;
  y: number;
  /** Индивидуальная толщина кольца площадки; если не задана — из настроек схемы. */
  outlineWidthMm?: number;
  /** Индивидуальный цвет площадки; если не задан — цвет группы или слоя. */
  color?: ElementColor;
  /** Группа пина; если не задана — элемент вне группы. */
  groupId?: string;
}

/**
 * Временная точка-цель. К ней притягиваются вершины линии; после создания
 * линии с вершиной в точке она удаляется.
 */
export interface DotElement {
  kind: 'dot';
  id: string;
  x: number;
  y: number;
  /** Индивидуальный цвет точки; если не задан — цвет группы или слоя. */
  color?: ElementColor;
  /** Группа точки; если не задана — элемент вне группы. */
  groupId?: string;
}

export interface TextElement {
  kind: 'text';
  id: string;
  x: number;
  y: number;
  text: string;
  sizeMm: number;
  rotationDeg: number;
  /** Группа надписи; если не задана — элемент вне группы. */
  groupId?: string;
}

export interface JumperElement {
  kind: 'jumper';
  id: string;
  from: Point;
  to: Point;
  /** Группа перемычки; если не задана — элемент вне группы. */
  groupId?: string;
}

export interface ComponentElement {
  kind: 'component';
  id: string;
  componentId: string;
  x: number;
  y: number;
  rotationDeg: number;
  /** Группа компонента; если не задана — элемент вне группы. */
  groupId?: string;
}

export type SchematicElement =
  | TraceElement
  | PinElement
  | DotElement
  | TextElement
  | JumperElement
  | ComponentElement;

export type SchematicElementKind = SchematicElement['kind'];

export interface SchematicGroup {
  id: string;
  name: string;
  color?: ElementColor;
}

export interface SchematicSettings {
  widthMm: number;
  heightMm: number;
  gridMm: number;
  traceWidthMm: number;
  pinDiameterMm: number;
  silkWidthMm: number;
  chamferMm: number;
  textSizeMm: number;
  snapToGrid: boolean;
}

export interface Schematic {
  schemaVersion: 1;
  id: string;
  name: string;
  settings: SchematicSettings;
  gcode: GcodeSettings;
  elements: SchematicElement[];
  groups: SchematicGroup[];
  createdAt: string;
  updatedAt: string;
}

export const SCHEMATIC_SCHEMA_VERSION = 1 as const;

export const PIN_HOLE_RATIO = 0.5;
