/**
 * @fileoverview Осевой выводной резистор 1/4 Вт (DIN 0207).
 */

import { silkRectMarkup, silkTextMarkup } from '@/shared/lib/pcb-markup';

import type { ComponentDefinition, ComponentPin } from '../../model/types';
import { pinsMarkup } from '../pins-markup';

const pins: ComponentPin[] = [
  {
    id: '1',
    x: 0.8,
    y: 1.2,
    padDiameterMm: 1.6,
    holeDiameterMm: 0.8,
  },
  {
    id: '2',
    x: 10.96,
    y: 1.2,
    padDiameterMm: 1.6,
    holeDiameterMm: 0.8,
  },
];

const resistorAxial: ComponentDefinition = {
  id: 'resistor-axial',
  name: 'Резистор осевой',
  category: 'passive',
  description:
    'Выводной резистор 1/4 Вт: корпус 6,3 × 2,4 мм, шаг выводов 10,16 мм, площадки Ø1,6 мм с отверстием Ø0,8 мм.',
  sizeMm: { widthMm: 11.76, heightMm: 2.4 },
  svg: `<g>
    ${pinsMarkup(pins)}
    ${silkRectMarkup(2.73, 0.1, 6.3, 2.2, 0.18, 0.2)}
    ${silkTextMarkup('R', { x: 5.88, y: 1.2, sizeMm: 1.1, strokeWidthMm: 0.18 })}
  </g>`,
  pins,
  source: {
    title: 'YAGEO CFR Series — Carbon Film Resistors (DIN 0207, 1/4 W)',
    url: 'https://www.unikeyic.com/media/datasheet/fb/5d/9337/fb/5973bed06a59365faca5e75c5522c4d5.pdf',
  },
  tags: ['резистор', 'through-hole', 'axial'],
};

export default resistorAxial;
