/**
 * @fileoverview Корпус DIP-4: шаг 2,54 мм, расстояние между рядами 7,62 мм.
 */

import {
  padRingMarkup,
  silkDotMarkup,
  silkPathMarkup,
  silkRectMarkup,
  silkTextMarkup,
} from '@/shared/lib/pcb-markup';

import type { ComponentDefinition } from '../../model/types';

const dip4: ComponentDefinition = {
  id: 'dip-4',
  name: 'DIP-4',
  category: 'ic',
  description:
    'Корпус DIP-4 (например, оптопара PC817): шаг выводов 2,54 мм, расстояние между рядами 7,62 мм, площадки Ø1,6 мм с отверстием Ø0,8 мм. Выемка и точка у первого вывода.',
  sizeMm: { widthMm: 10.16, heightMm: 5.08 },
  svg: `<g>
    ${padRingMarkup(1.27, 1.27, 1.6, 0.8)}
    ${padRingMarkup(1.27, 3.81, 1.6, 0.8)}
    ${padRingMarkup(8.89, 1.27, 1.6, 0.8)}
    ${padRingMarkup(8.89, 3.81, 1.6, 0.8)}
    ${silkRectMarkup(2.54, 0.45, 5.08, 4.18, 0.18, 0.2)}
    ${silkPathMarkup('M4.45 0.45 A0.63 0.63 0 0 0 5.71 0.45', 0.18)}
    ${silkDotMarkup(1.27, 0.15, 0.15)}
    ${silkTextMarkup('DIP-4', { x: 5.08, y: 2.54, sizeMm: 1.1, strokeWidthMm: 0.16 })}
  </g>`,
  source: {
    title: 'UMW PC817 — DIP-4 package outline dimensions',
    url: 'https://www.umw-ic.com/static/pdf/70204deddb9b1d63c92e6c21e3418ea9.pdf',
  },
  tags: ['микросхема', 'DIP', 'through-hole'],
};

export default dip4;
