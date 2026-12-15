/**
 * @fileoverview Керамический дисковый конденсатор.
 */

import { silkCircleMarkup, silkTextMarkup } from '@/shared/lib/pcb-markup';

import type { ComponentDefinition, ComponentPin } from '../../model/types';
import { pinsMarkup } from '../pins-markup';

const pins: ComponentPin[] = [
  {
    id: '1',
    x: 1.46,
    y: 4,
    padDiameterMm: 1.6,
    holeDiameterMm: 0.8,
  },
  {
    id: '2',
    x: 6.54,
    y: 4,
    padDiameterMm: 1.6,
    holeDiameterMm: 0.8,
  },
];

const capacitorCeramic: ComponentDefinition = {
  id: 'capacitor-ceramic',
  name: 'Конденсатор керамический',
  category: 'passive',
  description:
    'Керамический дисковый конденсатор: шаг выводов 5,08 мм, условный контур корпуса Ø8 мм, площадки Ø1,6 мм с отверстием Ø0,8 мм.',
  sizeMm: { widthMm: 8, heightMm: 8 },
  svg: `<g>
    ${pinsMarkup(pins)}
    ${silkCircleMarkup(4, 4, 3.9, 0.18)}
    ${silkTextMarkup('C', { x: 4, y: 4, sizeMm: 1.6, strokeWidthMm: 0.2 })}
  </g>`,
  pins,
  source: {
    title:
      'Velleman — керамический дисковый конденсатор, шаг выводов 5,08 мм, корпус Ø8 мм',
    url: 'https://www.velleman.eu/products/view/condensador-ceramico-560pf-c560/?id=5041',
  },
  tags: ['конденсатор', 'керамика', 'through-hole'],
};

export default capacitorCeramic;
