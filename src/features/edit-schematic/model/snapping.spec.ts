import { describe, expect, it } from 'vitest';

import { snapPoint, snapToGrid } from './snapping';

describe('snapping', () => {
  it('округляет к сетке', () => {
    expect(snapToGrid({ x: 1.3, y: -1.6 }, 1)).toEqual({ x: 1, y: -2 });
    expect(snapToGrid({ x: 5.08, y: 2.54 }, 2.54)).toEqual({
      x: 5.08,
      y: 2.54,
    });
  });

  it('притягивает к ближайшей целевой точке в пределах порога', () => {
    const target = snapPoint(
      { x: 10.2, y: 10.1 },
      {
        gridMm: 1,
        snapToGrid: true,
        targets: [{ x: 10, y: 10 }],
        thresholdMm: 0.5,
      },
    );
    expect(target).toEqual({ x: 10, y: 10 });
    const grid = snapPoint(
      { x: 10.2, y: 10.1 },
      {
        gridMm: 1,
        snapToGrid: true,
        targets: [{ x: 20, y: 20 }],
        thresholdMm: 0.5,
      },
    );
    expect(grid).toEqual({ x: 10, y: 10 });
    const free = snapPoint(
      { x: 10.2, y: 10.1 },
      { gridMm: 1, snapToGrid: false, targets: [], thresholdMm: 0.5 },
    );
    expect(free).toEqual({ x: 10.2, y: 10.1 });
  });

  it('не выравнивает точку по оси при привязке к сетке', () => {
    expect(
      snapPoint(
        { x: 3.2, y: 10.4 },
        { gridMm: 1, snapToGrid: true, targets: [], thresholdMm: 1 },
      ),
    ).toEqual({ x: 3, y: 10 });
  });
});
