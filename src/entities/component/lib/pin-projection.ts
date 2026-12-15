/**
 * @fileoverview Проекция выводов компонента на плату с учётом положения и поворота.
 */

import { roundNumber } from '@/shared/lib/geometry';
import type { Point } from '@/shared/lib/geometry';

import type { ComponentDefinition, ComponentPin } from '../model/types';

export interface ComponentPlacement {
  readonly x: number;
  readonly y: number;
  readonly rotationDeg: number;
}

export interface ProjectedComponentPin {
  readonly pin: ComponentPin;
  readonly world: Point;
}

function rotatePoint(point: Point, center: Point, angleDeg: number): Point {
  const angle = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

export function projectComponentPoint(
  definition: ComponentDefinition,
  placement: ComponentPlacement,
  localPoint: Point,
): Point {
  const center = {
    x: definition.sizeMm.widthMm / 2,
    y: definition.sizeMm.heightMm / 2,
  };
  const rotated = rotatePoint(localPoint, center, placement.rotationDeg);
  return {
    x: roundNumber(placement.x + rotated.x),
    y: roundNumber(placement.y + rotated.y),
  };
}

export function projectComponentPins(
  definition: ComponentDefinition,
  placement: ComponentPlacement,
): ProjectedComponentPin[] {
  return definition.pins.map(pin => ({
    pin,
    world: projectComponentPoint(definition, placement, { x: pin.x, y: pin.y }),
  }));
}

/**
 * Левый верхний угол компонента, при котором указанный вывод попадёт в target.
 * Используется при размещении и предпросмотре компонента.
 */
export function getComponentOriginForPin(
  definition: ComponentDefinition,
  pin: ComponentPin,
  target: Point,
  rotationDeg: number,
): Point {
  const center = {
    x: definition.sizeMm.widthMm / 2,
    y: definition.sizeMm.heightMm / 2,
  };
  const rotated = rotatePoint({ x: pin.x, y: pin.y }, center, rotationDeg);
  return {
    x: roundNumber(target.x - rotated.x),
    y: roundNumber(target.y - rotated.y),
  };
}
