import { describe, expect, it } from 'vitest';

import {
  buildTraceClipCircles,
  chamferFromPointer,
  chamferPolyline,
  clipPolylineByCircles,
  createJumperArcPoints,
  getTraceCornerHandles,
  isFreeTracePoint,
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

describe('индивидуальные фаски углов', () => {
  const corner = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
  ];

  it('применяет фаску к одному углу при общей фаске 0', () => {
    expect(chamferPolyline(corner, 0, [2])).toEqual([
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      { x: 10, y: 2 },
      { x: 10, y: 10 },
    ]);
  });

  it('фаска 0 у угла перекрывает общую фаску', () => {
    expect(chamferPolyline(corner, 2, [0])).toEqual(corner);
  });

  it('null использует общую фаску', () => {
    expect(chamferPolyline(corner, 2, [null])).toEqual([
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      { x: 10, y: 2 },
      { x: 10, y: 10 },
    ]);
  });

  it('строит маркеры углов по середине среза', () => {
    expect(getTraceCornerHandles(corner, 2)).toEqual([
      {
        cornerIndex: 1,
        point: { x: 9, y: 1 },
        chamferMm: 2,
        maxChamferMm: 4.5,
      },
    ]);
    expect(getTraceCornerHandles(corner, 0)).toEqual([
      {
        cornerIndex: 1,
        point: { x: 10, y: 0 },
        chamferMm: 0,
        maxChamferMm: 4.5,
      },
    ]);
  });

  it('не показывает маркер прямого (коллинеарного) угла', () => {
    expect(
      getTraceCornerHandles(
        [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
          { x: 20, y: 0 },
        ],
        0,
      ),
    ).toEqual([]);
  });

  it('переводит перетаскивание маркера в размер фаски', () => {
    expect(chamferFromPointer(corner, 1, { x: 9, y: 1 })).toBeCloseTo(2);
    expect(chamferFromPointer(corner, 1, { x: 10, y: 0 })).toBeCloseTo(0);
    expect(chamferFromPointer(corner, 1, { x: 0, y: 0 })).toBeCloseTo(4.5);
  });
});

describe('isFreeTracePoint', () => {
  it('считает точку свободной вне окружности отверстия', () => {
    const circles = [{ x: 10, y: 0, radius: 0.4 }];
    expect(isFreeTracePoint({ x: 10.5, y: 0 }, circles)).toBe(true);
    expect(isFreeTracePoint({ x: 10.2, y: 0 }, circles)).toBe(false);
    expect(isFreeTracePoint({ x: 10.4, y: 0 }, circles)).toBe(false);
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

  it('строит радиус выреза по отверстию площадки', () => {
    const circles = buildTraceClipCircles([
      { x: 1, y: 2, holeDiameterMm: 0.8 },
    ]);
    expect(circles[0]?.radius).toBeCloseTo(0.4);
  });

  it('не вырезает сплошные площадки без отверстия', () => {
    const circles = buildTraceClipCircles([{ x: 1, y: 2, holeDiameterMm: 0 }]);
    expect(circles).toEqual([]);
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
