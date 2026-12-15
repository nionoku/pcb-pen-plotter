/**
 * @fileoverview Разметка контактных площадок по описанию выводов компонента.
 *
 * Помощник используется при подготовке JSON-файла: кольца площадок,
 * сгенерированные из `pins`, сохраняются в поле `svg`. Это помогает держать
 * визуальные и расчётные центры площадок согласованными.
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
