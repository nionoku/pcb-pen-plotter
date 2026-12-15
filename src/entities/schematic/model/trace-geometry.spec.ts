import { describe, expect, it } from 'vitest';

import {
  buildPinClipCircles,
  chamferPolyline,
  clipPolylineByCircles,
  createJumperArcPoints,
} from './trace-geometry';

describe('chamferPolyline', () => {
  it('срезает прямой угол фаской 45°', () => {
    const result = chamferPolyline(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
      2,
    );
    expect(result).toEqual([
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      { x: 10, y: 2 },
      { x: 10, y: 10 },
    ]);
  });

  it('не фаскирует при нулевом значении и короткие сегменты ограничивают фаску', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 10 },
    ];
    expect(chamferPolyline(points, 0)).toEqual(points);
    const result = chamferPolyline(points, 5);
    expect(result[1]).toEqual({ x: 1.1, y: 0 });
    expect(result[2]).toEqual({ x: 2, y: 0.9 });
  });

  it('удаляет подряд идущие одинаковые точки', () => {
    expect(
      chamferPolyline(
        [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
          { x: 10, y: 0 },
        ],
        1,
      ),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ]);
  });
});

describe('clipPolylineByCircles', () => {
  it('разрывает линию по середине пина', () => {
    const fragments = clipPolylineByCircles(
      [
        { x: 0, y: 0 },
        { x: 20, y: 0 },
      ],
      [{ x: 10, y: 0, radius: 2.5 }],
    );
    expect(fragments.length).toBe(2);
    expect(fragments[0]?.[1]?.x).toBeCloseTo(7.5);
    expect(fragments[1]?.[0]?.x).toBeCloseTo(12.5);
  });

  it('обрезает линию у пина на конце и сохраняет короткий остаток', () => {
    const fragments = clipPolylineByCircles(
      [
        { x: 0, y: 0 },
        { x: 20, y: 0 },
      ],
      [{ x: 20, y: 0, radius: 2.5 }],
    );
    expect(fragments.length).toBe(1);
    expect(fragments[0]?.[1]?.x).toBeCloseTo(17.5);
  });

  it('не меняет линию, если пин вне её', () => {
    const fragments = clipPolylineByCircles(
      [
        { x: 0, y: 0 },
        { x: 20, y: 0 },
      ],
      [{ x: 10, y: 5, radius: 2.5 }],
    );
    expect(fragments).toEqual([
      [
        { x: 0, y: 0 },
        { x: 20, y: 0 },
      ],
    ]);
  });

  it('убирает угол, попавший в пин, и разделяет фрагменты', () => {
    const fragments = clipPolylineByCircles(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
      [{ x: 10, y: 0, radius: 3 }],
    );
    expect(fragments.length).toBe(2);
    expect(fragments[0]?.[1]?.x).toBeCloseTo(7);
    expect(fragments[1]?.[0]?.x).toBeCloseTo(10);
    expect(fragments[1]?.[0]?.y).toBeCloseTo(3);
  });

  it('строит радиус выреза по внешнему диаметру пина и толщине линии', () => {
    const circles = buildPinClipCircles([{ x: 1, y: 2 }], 1.6, 1);
    expect(circles[0]?.radius).toBeCloseTo(1.3);
  });
});

describe('createJumperArcPoints', () => {
  it('строит дугу вверх над горизонтальным отрезком', () => {
    const points = createJumperArcPoints({ x: 0, y: 0 }, { x: 10, y: 0 });
    expect(points[0]).toEqual({ x: 0, y: 0 });
    expect(points[points.length - 1]).toEqual({ x: 10, y: 0 });
    const apex = points[Math.floor(points.length / 2)];
    expect(apex?.x).toBeCloseTo(5);
    expect(apex?.y).toBeLessThan(0);
  });

  it('не строит дугу для совпадающих точек', () => {
    expect(createJumperArcPoints({ x: 1, y: 1 }, { x: 1, y: 1 })).toEqual([]);
  });
});
