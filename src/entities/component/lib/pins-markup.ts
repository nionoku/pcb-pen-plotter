/**
 * @fileoverview Разметка контактных площадок по описанию выводов компонента.
 *
 * Один и тот же массив `pins` используется для отрисовки площадок и для
 * привязки/обрезки трасс, поэтому визуальные и расчётные центры совпадают.
 */

import { padRingMarkup } from '@/shared/lib/pcb-markup';

import type { ComponentPin } from '../model/types';

export function pinsMarkup(pins: readonly ComponentPin[]): string {
  return pins
    .map(pin =>
      padRingMarkup(pin.x, pin.y, pin.padDiameterMm, pin.holeDiameterMm),
    )
    .join('\n    ');
}
