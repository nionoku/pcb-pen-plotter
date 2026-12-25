import { describe, expect, it } from 'vitest';

import { createDefaultSchematicSettings } from './defaults';
import {
  getDefaultPinOutlineWidthMm,
  getPinPadGeometry,
  getTextStrokeWidthMm,
  getTraceWidthMm,
} from './element-dimensions';
import type { PinElement, TextElement, TraceElement } from './types';

const settings = createDefaultSchematicSettings();
const pin: PinElement = { kind: 'pin', id: 'pin', x: 0, y: 0 };
const trace: TraceElement = {
  kind: 'trace',
  id: 'trace',
  points: [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
  ],
};
const text: TextElement = {
  kind: 'text',
  id: 'text',
  x: 0,
  y: 0,
  text: 'ПЛАТА',
  sizeMm: 2,
  rotationDeg: 0,
};
const referenceTextSettings = { ...settings, textSizeMm: 2 };

describe('element dimensions', () => {
  it('использует общую ширину линии по умолчанию', () => {
    expect(getTraceWidthMm(trace, settings)).toBe(settings.traceWidthMm);
  });

  it('использует индивидуальную ширину линии', () => {
    expect(getTraceWidthMm({ ...trace, widthMm: 2.4 }, settings)).toBe(2.4);
  });

  it('использует размер надписи 1.2 мм по умолчанию', () => {
    expect(settings.textSizeMm).toBe(1.2);
  });

  it('масштабирует толщину штриха надписи вместе с размером', () => {
    expect(getTextStrokeWidthMm(text, referenceTextSettings)).toBeCloseTo(0.3);
    expect(
      getTextStrokeWidthMm({ ...text, sizeMm: 4 }, referenceTextSettings),
    ).toBeCloseTo(0.6);
    expect(
      getTextStrokeWidthMm({ ...text, sizeMm: 1 }, referenceTextSettings),
    ).toBeCloseTo(0.15);
  });

  it('учитывает общую ширину шелкографии для надписи', () => {
    expect(
      getTextStrokeWidthMm(
        { ...text, sizeMm: 4 },
        { ...referenceTextSettings, silkWidthMm: 0.6 },
      ),
    ).toBeCloseTo(1.2);
  });

  it('строит геометрию пина по умолчанию', () => {
    expect(getPinPadGeometry(pin, settings)).toEqual({
      outerDiameterMm: 1.6,
      holeDiameterMm: 0.8,
      outlineWidthMm: 0.4,
    });
    expect(getDefaultPinOutlineWidthMm(settings)).toBe(0.4);
  });

  it('использует общий диаметр отверстия пина', () => {
    const custom = { ...settings, pinHoleDiameterMm: 1.2 };
    const geometry = getPinPadGeometry(pin, custom);
    expect(geometry.outerDiameterMm).toBe(1.6);
    expect(geometry.holeDiameterMm).toBe(1.2);
    expect(geometry.outlineWidthMm).toBeCloseTo(0.2);
    expect(getDefaultPinOutlineWidthMm(custom)).toBeCloseTo(0.2);
  });

  it('ограничивает отверстие пина допустимым диапазоном', () => {
    expect(
      getPinPadGeometry(pin, { ...settings, pinHoleDiameterMm: 3 })
        .holeDiameterMm,
    ).toBeCloseTo(1.58);
    expect(
      getPinPadGeometry(pin, { ...settings, pinHoleDiameterMm: 0 }),
    ).toEqual({
      outerDiameterMm: 1.6,
      holeDiameterMm: 0,
      outlineWidthMm: 0.8,
    });
  });

  it('пересчитывает отверстие пина при индивидуальной окантовке', () => {
    expect(
      getPinPadGeometry({ ...pin, outlineWidthMm: 0.3 }, settings),
    ).toEqual({
      outerDiameterMm: 1.6,
      holeDiameterMm: 1,
      outlineWidthMm: 0.3,
    });
  });

  it('не даёт окантовке выйти за половину внешнего диаметра', () => {
    expect(getPinPadGeometry({ ...pin, outlineWidthMm: 2 }, settings)).toEqual({
      outerDiameterMm: 1.6,
      holeDiameterMm: 0,
      outlineWidthMm: 0.8,
    });
  });
});
