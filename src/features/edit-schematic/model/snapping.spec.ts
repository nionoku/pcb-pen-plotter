import { describe, expect, it } from 'vitest';

import { snapLineCandidate, snapPoint, snapToGrid } from './snapping';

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

  it('ограничивает следующую точку трассы горизонталью или вертикалью', () => {
    expect(
      snapLineCandidate(
        { x: 0, y: 0 },
        { x: 10.4, y: 3.2 },
        { gridMm: 1, snapToGrid: true, targets: [], thresholdMm: 1 },
      ),
    ).toEqual({ x: 10, y: 0 });
    expect(
      snapLineCandidate(
        { x: 0, y: 0 },
        { x: 3.2, y: 10.4 },
        { gridMm: 1, snapToGrid: true, targets: [], thresholdMm: 1 },
      ),
    ).toEqual({ x: 0, y: 10 });
  });

  it('притягивает конец линии к цели на той же оси', () => {
    const candidate = snapLineCandidate(
      { x: 0, y: 0 },
      { x: 9.8, y: 5 },
      {
        gridMm: 1,
        snapToGrid: true,
        targets: [{ x: 10, y: 0 }],
        thresholdMm: 0.5,
      },
    );
    expect(candidate).toEqual({ x: 10, y: 0 });
  });
});
