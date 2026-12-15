/**
 * @fileoverview ESP32-C3 Super Mini: 18 × 22,52 мм, 2 × 8 выводов.
 */

import {
  silkDotMarkup,
  silkRectMarkup,
  silkTextMarkup,
} from '@/shared/lib/pcb-markup';

import type { ComponentDefinition, ComponentPin } from '../../model/types';
import { pinsMarkup } from '../pins-markup';

const PIN_PITCH_MM = 2.54;
const ROW_SPACING_MM = 15.24;
const BOARD_WIDTH_MM = 18;
const BOARD_HEIGHT_MM = 22.52;
const PAD_DIAMETER_MM = 1.6;
const PAD_HOLE_MM = 0.8;
const ROW_X_LEFT_MM = (BOARD_WIDTH_MM - ROW_SPACING_MM) / 2;
const ROW_X_RIGHT_MM = ROW_X_LEFT_MM + ROW_SPACING_MM;
const FIRST_PIN_Y_MM = (BOARD_HEIGHT_MM - PIN_PITCH_MM * 7) / 2;

const pins: ComponentPin[] = [];
for (let index = 0; index < 8; index += 1) {
  const y = FIRST_PIN_Y_MM + index * PIN_PITCH_MM;
  pins.push({
    id: String(index + 1),
    x: ROW_X_LEFT_MM,
    y,
    padDiameterMm: PAD_DIAMETER_MM,
    holeDiameterMm: PAD_HOLE_MM,
  });
  pins.push({
    id: String(16 - index),
    x: ROW_X_RIGHT_MM,
    y,
    padDiameterMm: PAD_DIAMETER_MM,
    holeDiameterMm: PAD_HOLE_MM,
  });
}

const esp32C3SuperMini: ComponentDefinition = {
  id: 'esp32-c3-super-mini',
  name: 'ESP32-C3 Super Mini',
  category: 'module',
  description:
    'Плата ESP32-C3 Super Mini 18 × 22,52 мм: два ряда по 8 выводов, шаг 2,54 мм, расстояние между рядами 15,24 мм. Встречающаяся спецификация 18 × 23 мм; принят размер 22,52 × 18 мм. Площадки Ø1,6 мм, отверстия Ø0,8 мм.',
  sizeMm: { widthMm: BOARD_WIDTH_MM, heightMm: BOARD_HEIGHT_MM },
  svg: `<g>
    ${silkRectMarkup(0.1, 0.1, 17.8, 22.32, 0.18, 0.8)}
    ${silkRectMarkup(6.6, 0.1, 4.8, 2.6, 0.18, 0.4)}
    ${silkDotMarkup(ROW_X_LEFT_MM, 1.25, 0.16)}
    ${silkTextMarkup('ESP32-C3', { x: 9, y: 10.2, sizeMm: 1.7, strokeWidthMm: 0.2 })}
    ${silkTextMarkup('Super Mini', { x: 9, y: 12.3, sizeMm: 1.15, strokeWidthMm: 0.16 })}
    ${pinsMarkup(pins)}
  </g>`,
  pins,
  source: {
    title:
      'ESP32-C3 SuperMini — dimensions 22.52 × 18 mm (2 × 8 pins, 15.24 mm between rows)',
    url: 'https://xemstudio.com/objects/esp32-c3-supermini/esp32-c3-supermini/',
  },
  tags: ['ESP32', 'Wi-Fi', 'Bluetooth', 'модуль'],
};

export default esp32C3SuperMini;
