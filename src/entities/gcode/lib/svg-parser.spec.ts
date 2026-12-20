import { describe, expect, it } from 'vitest';

import { parseSvgArtwork } from './svg-parser';

const SVG_HEADER =
  '<svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="40mm" viewBox="0 0 60 40">';

describe('parseSvgArtwork', () => {
  it('читает размеры и фигуры с учётом transform', () => {
    const svg = `${SVG_HEADER}<g transform="translate(10 20)"><rect x="0" y="0" width="10" height="5" fill="none" stroke="currentColor" stroke-width="1"/><circle cx="20" cy="0" r="2" fill="currentColor" stroke="none"/><polyline points="0,0 5,0 5,5" fill="none" stroke="currentColor" stroke-width="0.5"/></g></svg>`;
    const parsed = parseSvgArtwork(svg);
    expect(parsed.widthMm).toBe(60);
    expect(parsed.heightMm).toBe(40);
    expect(parsed.jobs.length).toBe(3);
    const [rectJob, circleJob, lineJob] = parsed.jobs;
    expect(rectJob?.kind).toBe('stroke');
    if (rectJob?.kind === 'stroke') {
      expect(rectJob.closed).toBe(true);
      expect(rectJob.widthMm).toBeCloseTo(1);
      expect(rectJob.points[0]).toEqual({ x: 10, y: 20 });
    }
    expect(circleJob?.kind).toBe('fill');
    if (circleJob?.kind === 'fill') {
      expect(circleJob.paths[0]?.[0]?.x).toBeCloseTo(32);
    }
    expect(lineJob?.kind).toBe('stroke');
    if (lineJob?.kind === 'stroke') {
      expect(lineJob.closed).toBe(false);
      expect(lineJob.widthMm).toBeCloseTo(0.5);
      expect(lineJob.points[2]).toEqual({ x: 15, y: 25 });
    }
  });

  it('масштабирует толщину штриха при transform scale', () => {
    const svg = `${SVG_HEADER}<g transform="scale(2)"><line x1="1" y1="1" x2="3" y2="1" stroke="currentColor" stroke-width="0.5"/></g></svg>`;
    const parsed = parseSvgArtwork(svg);
    const job = parsed.jobs[0];
    expect(job?.kind).toBe('stroke');
    if (job?.kind === 'stroke') {
      expect(job.widthMm).toBeCloseTo(1);
      expect(job.points[0]).toEqual({ x: 2, y: 2 });
      expect(job.points[1]).toEqual({ x: 6, y: 2 });
    }
  });

  it('разбирает кривые, дуги и закрытые контуры path', () => {
    const svg = `${SVG_HEADER}<path d="M0 0 C0 10 10 10 10 0 A5 5 0 0 1 20 0 Z" fill="none" stroke="currentColor" stroke-width="1"/></svg>`;
    const parsed = parseSvgArtwork(svg);
    const job = parsed.jobs[0];
    expect(job?.kind).toBe('stroke');
    if (job?.kind === 'stroke') {
      expect(job.closed).toBe(true);
      expect(job.points.length).toBeGreaterThan(10);
      for (const point of job.points) {
        expect(Number.isFinite(point.x)).toBe(true);
        expect(Number.isFinite(point.y)).toBe(true);
      }
    }
  });

  it('читает повторение замкнутого контура', () => {
    const svg = `${SVG_HEADER}<g data-gcode-repeat="2"><circle cx="10" cy="10" r="2" fill="none" stroke="currentColor" stroke-width="0.4"/></g></svg>`;
    const parsed = parseSvgArtwork(svg);
    const job = parsed.jobs[0];
    expect(job?.kind).toBe('stroke');
    if (job?.kind === 'stroke') {
      expect(job.closed).toBe(true);
      expect(job.repeat).toBe(2);
    }
  });

  it('читает плоский торец штриха', () => {
    const svg = `${SVG_HEADER}<line x1="0" y1="0" x2="10" y2="0" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="butt"/></svg>`;
    const parsed = parseSvgArtwork(svg);
    const job = parsed.jobs[0];
    expect(job?.kind).toBe('stroke');
    if (job?.kind === 'stroke') {
      expect(job.lineCap).toBe('butt');
    }
  });

  it('поддерживает evenodd для двух окружностей в одном path', () => {
    const ring =
      'M10 10 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 m2 0 a3 3 0 1 1 -6 0 a3 3 0 1 1 6 0';
    const svg = `${SVG_HEADER}<path d="${ring}" fill="currentColor" fill-rule="evenodd" stroke="none"/></svg>`;
    const parsed = parseSvgArtwork(svg);
    const job = parsed.jobs[0];
    expect(job?.kind).toBe('fill');
    if (job?.kind === 'fill') {
      expect(job.fillRule).toBe('evenodd');
      expect(job.paths.length).toBe(2);
    }
  });
});
