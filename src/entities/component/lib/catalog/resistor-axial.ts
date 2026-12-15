/**
 * @fileoverview Осевой выводной резистор 1/4 Вт (DIN 0207).
 */

import {
  padRingMarkup,
  silkRectMarkup,
  silkTextMarkup,
} from '@/shared/lib/pcb-markup';

import type { ComponentDefinition } from '../../model/types';

const resistorAxial: ComponentDefinition = {
  id: 'resistor-axial',
  name: 'Резистор осевой',
  category: 'passive',
  description:
    'Выводной резистор 1/4 Вт: корпус 6,3 × 2,4 мм, шаг выводов 10,16 мм, площадки Ø1,6 мм с отверстием Ø0,8 мм.',
  sizeMm: { widthMm: 11.76, heightMm: 2.4 },
  svg: `<g>
    ${padRingMarkup(0.8, 1.2, 1.6, 0.8)}
    ${padRingMarkup(10.96, 1.2, 1.6, 0.8)}
    ${silkRectMarkup(2.73, 0.1, 6.3, 2.2, 0.18, 0.2)}
    ${silkTextMarkup('R', { x: 5.88, y: 1.2, sizeMm: 1.1, strokeWidthMm: 0.18 })}
  </g>`,
  source: {
    title: 'YAGEO CFR Series — Carbon Film Resistors (DIN 0207, 1/4 W)',
    url: 'https://www.unikeyic.com/media/datasheet/fb/5d/9337/fb/5973bed06a59365faca5e75c5522c4d5.pdf',
  },
  tags: ['резистор', 'through-hole', 'axial'],
};

export default resistorAxial;
