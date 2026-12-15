import { describe, expect, it } from 'vitest';

import { parseSvgArtwork } from '@/entities/gcode/lib/svg-parser';
import { pinsMarkup } from '@/entities/component/lib/pins-markup';

import { getAllComponentIds, getComponent, listComponents } from './registry';

const REQUIRED_IDS = [
  'resistor-axial',
  'dip-4',
  'esp32-c3-super-mini',
  'capacitor-ceramic',
];

describe('component registry', () => {
  it('содержит обязательные компоненты', () => {
    for (const id of REQUIRED_IDS) {
      expect(getComponent(id)).toBeDefined();
    }
    expect(getAllComponentIds().length).toBeGreaterThanOrEqual(
      REQUIRED_IDS.length,
    );
  });

  it('компоненты корректны и разбираются преобразователем SVG', () => {
    for (const component of listComponents()) {
      expect(component.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(component.source.url).toMatch(/^https?:\/\//);
      expect(component.source.title.length).toBeGreaterThan(0);
      expect(component.sizeMm.widthMm).toBeGreaterThan(0);
      expect(component.sizeMm.heightMm).toBeGreaterThan(0);
      expect(component.pins.length).toBeGreaterThan(0);
      const pinIds = new Set(component.pins.map(pin => pin.id));
      expect(pinIds.size).toBe(component.pins.length);
      for (const pin of component.pins) {
        expect(Number.isFinite(pin.x)).toBe(true);
        expect(Number.isFinite(pin.y)).toBe(true);
        expect(pin.x).toBeGreaterThanOrEqual(0);
        expect(pin.y).toBeGreaterThanOrEqual(0);
        expect(pin.x).toBeLessThanOrEqual(component.sizeMm.widthMm);
        expect(pin.y).toBeLessThanOrEqual(component.sizeMm.heightMm);
        expect(pin.padDiameterMm).toBeGreaterThan(0);
        expect(pin.holeDiameterMm).toBeGreaterThanOrEqual(0);
        expect(pin.holeDiameterMm).toBeLessThan(pin.padDiameterMm);
        expect(component.svg).toContain(pinsMarkup([pin]));
      }
      expect(component.svg.trim().startsWith('<g')).toBe(true);
      expect(component.svg.trim().endsWith('</g>')).toBe(true);
      expect(component.svg).not.toContain('<text');
      expect(component.svg).toContain('pcb-layer-layout');
      expect(component.svg).toContain('pcb-layer-silk');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${component.sizeMm.widthMm}mm" height="${component.sizeMm.heightMm}mm" viewBox="0 0 ${component.sizeMm.widthMm} ${component.sizeMm.heightMm}">${component.svg}</svg>`;
      const parsed = parseSvgArtwork(svg);
      expect(parsed.warnings).toEqual([]);
      expect(parsed.jobs.length).toBeGreaterThan(0);
      for (const job of parsed.jobs) {
        const points = job.kind === 'stroke' ? job.points : job.paths.flat();
        for (const point of points) {
          expect(Number.isFinite(point.x)).toBe(true);
          expect(Number.isFinite(point.y)).toBe(true);
          expect(point.x).toBeGreaterThanOrEqual(-0.01);
          expect(point.y).toBeGreaterThanOrEqual(-0.01);
          expect(point.x).toBeLessThanOrEqual(component.sizeMm.widthMm + 0.01);
          expect(point.y).toBeLessThanOrEqual(component.sizeMm.heightMm + 0.01);
        }
      }
    }
  });
});
