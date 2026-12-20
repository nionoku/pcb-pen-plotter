import { describe, expect, it } from 'vitest';

import { parseSvgArtwork } from '@/entities/gcode/lib/svg-parser';
import { createDefaultGcodeSettings } from '@/entities/gcode/model/defaults';
import { generateGcode } from '@/entities/gcode/lib/generate-gcode';

import { LAYOUT_LAYER_CLASS, SILK_LAYER_CLASS } from '@/shared/lib/pcb-markup';

import { createSchematic } from '../model/defaults';
import type { Schematic } from '../model/types';
import { renderSchematicArtwork, renderSchematicSvg } from './render-schematic';

function sampleSchematic(): Schematic {
  const schematic = createSchematic('Тестовая плата');
  schematic.settings.widthMm = 60;
  schematic.settings.heightMm = 40;
  schematic.settings.traceWidthMm = 1;
  schematic.settings.pinDiameterMm = 1.6;
  schematic.settings.silkWidthMm = 0.3;
  schematic.settings.chamferMm = 1;
  schematic.elements = [
    {
      kind: 'trace',
      id: 'trace-1',
      points: [
        { x: 10, y: 10 },
        { x: 30, y: 10 },
        { x: 30, y: 20 },
      ],
    },
    { kind: 'pin', id: 'pin-1', x: 20, y: 10 },
    {
      kind: 'text',
      id: 'text-1',
      x: 15,
      y: 30,
      text: 'ПЛАТА',
      sizeMm: 2,
      rotationDeg: 0,
    },
    {
      kind: 'jumper',
      id: 'jumper-1',
      from: { x: 10, y: 36 },
      to: { x: 20, y: 36 },
    },
    {
      kind: 'component',
      id: 'component-1',
      componentId: 'resistor-axial',
      x: 5,
      y: 25,
      rotationDeg: 90,
    },
  ];
  return schematic;
}

describe('renderSchematicArtwork', () => {
  it('рисует слои, разрывает трассу у пина, фаску, текст, перемычку и компонент', () => {
    const schematic = sampleSchematic();
    const artwork = renderSchematicArtwork(schematic);
    expect(artwork).toContain('id="layout"');
    expect(artwork).toContain('id="silkscreen"');
    expect(artwork).toContain('data-component-id="resistor-axial"');
    expect(artwork).toContain('translate(5 25) rotate(90 5.88 1.2)');
    expect(artwork).toContain('translate(15 30)');
    expect(artwork).toContain('stroke-width="0.3"');

    const svg = renderSchematicSvg(schematic);
    const parsed = parseSvgArtwork(svg);
    expect(parsed.warnings).toEqual([]);
    const traceJobs = parsed.jobs.filter(
      job => job.kind === 'stroke' && job.widthMm === 1,
    );
    expect(traceJobs.length).toBe(2);
    for (const job of traceJobs) {
      if (job.kind === 'stroke') {
        expect(job.lineCap).toBe('butt');
      }
    }
    const fragments = traceJobs.map(job =>
      job.kind === 'stroke' ? job.points : [],
    );
    for (const fragment of fragments) {
      for (const point of fragment) {
        expect(Math.hypot(point.x - 20, point.y - 10)).toBeGreaterThanOrEqual(
          0.4 - 0.001,
        );
      }
    }
    const fillJobs = parsed.jobs.filter(job => job.kind === 'fill');
    expect(fillJobs.length).toBe(2);
    const jumper = parsed.jobs.find(
      job => job.kind === 'stroke' && job.widthMm === 0.3,
    );
    expect(jumper).toBeDefined();
  });

  it('масштабирует толщину штриха надписи вместе с размером', () => {
    const schematic = createSchematic('Размер текста');
    schematic.settings.silkWidthMm = 0.3;
    schematic.settings.textSizeMm = 2;
    schematic.elements = [
      {
        kind: 'text',
        id: 'text-small',
        x: 10,
        y: 10,
        text: 'А',
        sizeMm: 2,
        rotationDeg: 0,
      },
      {
        kind: 'text',
        id: 'text-large',
        x: 30,
        y: 10,
        text: 'Б',
        sizeMm: 4,
        rotationDeg: 0,
      },
    ];
    const parsed = parseSvgArtwork(renderSchematicSvg(schematic));
    expect(parsed.warnings).toEqual([]);
    const widths = [
      ...new Set(
        parsed.jobs
          .filter(job => job.kind === 'stroke')
          .map(job => job.widthMm),
      ),
    ].sort((first, second) => first - second);
    expect(widths).toEqual([0.3, 0.6]);
  });

  it('применяет индивидуальные цвета элементов', () => {
    const schematic = createSchematic('Цвета');
    schematic.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points: [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
        ],
        color: 'red',
      },
      {
        kind: 'pin',
        id: 'pin',
        x: 20,
        y: 10,
        color: 'black',
      },
      {
        kind: 'dot',
        id: 'dot',
        x: 30,
        y: 10,
        color: 'blue',
      },
    ];
    const artwork = renderSchematicArtwork(schematic);
    expect(artwork).toContain('stroke="#f28b82"');
    expect(artwork).toContain('fill="#f28b82"');
    expect(artwork).toContain('stroke="#757570"');
    expect(artwork).toContain('fill="#a3c9e9"');
  });

  it('рисует индивидуальную ширину линии', () => {
    const schematic = createSchematic('Индивидуальная ширина');
    schematic.settings.traceWidthMm = 1;
    schematic.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points: [
          { x: 10, y: 10 },
          { x: 20, y: 10 },
        ],
        widthMm: 2,
      },
    ];
    const parsed = parseSvgArtwork(renderSchematicSvg(schematic));
    expect(parsed.warnings).toEqual([]);
    const stroke = parsed.jobs.find(job => job.kind === 'stroke');
    expect(stroke?.kind).toBe('stroke');
    if (stroke?.kind === 'stroke') {
      expect(stroke.widthMm).toBe(2);
    }
  });

  it('рисует индивидуальную окантовку пина', () => {
    const schematic = createSchematic('Окантовка');
    schematic.settings.pinDiameterMm = 1.6;
    schematic.elements = [
      {
        kind: 'pin',
        id: 'pin',
        x: 10,
        y: 10,
        outlineWidthMm: 0.3,
      },
    ];
    const artwork = renderSchematicArtwork(schematic);
    expect(artwork).toContain('stroke-width="0.3"');
    expect(artwork).toContain('r="0.65"');
    const parsed = parseSvgArtwork(renderSchematicSvg(schematic));
    expect(parsed.warnings).toEqual([]);
    const stroke = parsed.jobs.find(job => job.kind === 'stroke');
    expect(stroke?.kind).toBe('stroke');
    if (stroke?.kind === 'stroke') {
      expect(stroke.widthMm).toBeCloseTo(0.3, 5);
    }
  });

  it('обрезает трассу по отверстию пина с индивидуальной окантовкой', () => {
    const schematic = createSchematic('Отверстие пина');
    schematic.settings.traceWidthMm = 1;
    schematic.settings.pinDiameterMm = 1.6;
    schematic.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points: [
          { x: 0, y: 10 },
          { x: 20, y: 10 },
        ],
      },
      {
        kind: 'pin',
        id: 'pin',
        x: 20,
        y: 10,
        outlineWidthMm: 0.6,
      },
    ];
    const parsed = parseSvgArtwork(renderSchematicSvg(schematic));
    expect(parsed.warnings).toEqual([]);
    const trace = parsed.jobs.find(
      job => job.kind === 'stroke' && job.widthMm === 1,
    );
    expect(trace?.kind).toBe('stroke');
    if (trace?.kind === 'stroke') {
      expect(trace.points[trace.points.length - 1]?.x).toBeCloseTo(19.8, 3);
    }
  });

  it('рисует точку в слое макета', () => {
    const schematic = createSchematic('Точка');
    schematic.elements = [{ kind: 'dot', id: 'dot-1', x: 10, y: 20 }];
    const artwork = renderSchematicArtwork(schematic);
    expect(artwork).toContain('cx="10"');
    expect(artwork).toContain('cy="20"');
    const parsed = parseSvgArtwork(renderSchematicSvg(schematic));
    expect(parsed.warnings).toEqual([]);
    expect(parsed.jobs).toHaveLength(1);
    expect(parsed.jobs[0]?.kind).toBe('fill');
  });

  it('рисует прямую перемычку', () => {
    const schematic = createSchematic('Перемычка');
    schematic.settings.silkWidthMm = 0.3;
    schematic.elements = [
      {
        kind: 'jumper',
        id: 'jumper-1',
        from: { x: 10, y: 36 },
        to: { x: 20, y: 36 },
      },
    ];
    const parsed = parseSvgArtwork(renderSchematicSvg(schematic));
    expect(parsed.warnings).toEqual([]);
    expect(parsed.jobs).toHaveLength(1);
    const job = parsed.jobs[0];
    expect(job?.kind).toBe('stroke');
    if (job?.kind !== 'stroke') {
      return;
    }
    expect(job.points).toEqual([
      { x: 10, y: 36 },
      { x: 20, y: 36 },
    ]);
  });

  it('доводит трассу до кольца вывода компонента, не заходя в отверстие', () => {
    const schematic = createSchematic('Компонент');
    schematic.settings.traceWidthMm = 1;
    schematic.settings.chamferMm = 0;
    schematic.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points: [
          { x: 10, y: 10 },
          { x: 20, y: 10 },
        ],
      },
      {
        kind: 'component',
        id: 'component',
        componentId: 'resistor-axial',
        x: 19.2,
        y: 8.8,
        rotationDeg: 0,
      },
    ];
    const parsed = parseSvgArtwork(renderSchematicSvg(schematic));
    const traceJob = parsed.jobs.find(
      job => job.kind === 'stroke' && job.widthMm === 1,
    );
    expect(traceJob?.kind).toBe('stroke');
    if (!traceJob || traceJob.kind !== 'stroke') {
      return;
    }
    const end = traceJob.points[traceJob.points.length - 1];
    expect(end?.x).toBeCloseTo(19.6, 3);
    expect(end?.y).toBeCloseTo(10, 3);
    expect(traceJob.lineCap).toBe('butt');
    expect(parsed.jobs.filter(job => job.kind === 'fill').length).toBe(1);
  });

  it('помечает окружности пинов для повторения при подготовке SVG для G-code', () => {
    const schematic = createSchematic('Двойной пин');
    schematic.elements = [{ kind: 'pin', id: 'pin', x: 10, y: 10 }];
    const layers = { layout: true, silkscreen: false };
    const singleSvg = renderSchematicSvg(schematic, layers);
    const repeatedSvg = renderSchematicSvg(schematic, layers, {
      repeatPinRings: true,
    });
    const single = parseSvgArtwork(singleSvg).jobs.find(
      job => job.kind === 'stroke',
    );
    const repeated = parseSvgArtwork(repeatedSvg).jobs.find(
      job => job.kind === 'stroke',
    );
    expect(repeatedSvg).toContain('data-gcode-repeat="2"');
    expect(single?.kind).toBe('stroke');
    expect(repeated?.kind).toBe('stroke');
    if (single?.kind === 'stroke' && repeated?.kind === 'stroke') {
      expect(single.repeat).toBeUndefined();
      expect(repeated.repeat).toBe(2);
    }
  });

  it('меняет диаметр отверстий площадок компонента по общей настройке', () => {
    const schematic = createSchematic('Отверстия компонента');
    schematic.settings.pinHoleDiameterMm = 1;
    schematic.elements = [
      {
        kind: 'component',
        id: 'component',
        componentId: 'resistor-axial',
        x: 0,
        y: 0,
        rotationDeg: 0,
      },
    ];
    const artwork = renderSchematicArtwork(schematic);
    expect(artwork).toContain('r="0.65"');
    expect(artwork).toContain('stroke-width="0.3"');
    expect(artwork).not.toContain('r="0.6"');
  });

  it('меняет внешний диаметр площадок компонента по общей настройке', () => {
    const schematic = createSchematic('Площадки компонента');
    schematic.settings.pinDiameterMm = 2;
    schematic.settings.pinHoleDiameterMm = 1;
    schematic.elements = [
      {
        kind: 'component',
        id: 'component',
        componentId: 'resistor-axial',
        x: 0,
        y: 0,
        rotationDeg: 0,
      },
    ];
    const artwork = renderSchematicArtwork(schematic);
    expect(artwork).toContain('r="0.75"');
    expect(artwork).toContain('stroke-width="0.5"');
    expect(artwork).not.toContain('r="0.6"');
  });

  it('обрезает трассу по отверстию компонента с общей настройкой', () => {
    const schematic = createSchematic('Компонент с отверстием');
    schematic.settings.traceWidthMm = 1;
    schematic.settings.chamferMm = 0;
    schematic.settings.pinHoleDiameterMm = 1.2;
    schematic.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points: [
          { x: 10, y: 10 },
          { x: 20, y: 10 },
        ],
      },
      {
        kind: 'component',
        id: 'component',
        componentId: 'resistor-axial',
        x: 19.2,
        y: 8.8,
        rotationDeg: 0,
      },
    ];
    const parsed = parseSvgArtwork(renderSchematicSvg(schematic));
    const traceJob = parsed.jobs.find(
      job => job.kind === 'stroke' && job.widthMm === 1,
    );
    expect(traceJob?.kind).toBe('stroke');
    if (!traceJob || traceJob.kind !== 'stroke') {
      return;
    }
    const end = traceJob.points[traceJob.points.length - 1];
    expect(end?.x).toBeCloseTo(19.4, 3);
    expect(end?.y).toBeCloseTo(10, 3);
  });

  it('рисует индивидуальную фаску угла трассы', () => {
    const schematic = createSchematic('Фаска');
    schematic.settings.chamferMm = 0;
    schematic.settings.widthMm = 20;
    schematic.settings.heightMm = 20;
    schematic.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points: [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
          { x: 10, y: 10 },
        ],
        cornerChamfers: [2],
      },
    ];
    const parsed = parseSvgArtwork(renderSchematicSvg(schematic));
    const traceJob = parsed.jobs.find(
      job => job.kind === 'stroke' && job.widthMm === 1,
    );
    expect(traceJob?.kind).toBe('stroke');
    if (traceJob?.kind === 'stroke') {
      expect(traceJob.points).toEqual([
        { x: 0, y: 0 },
        { x: 8, y: 0 },
        { x: 10, y: 2 },
        { x: 10, y: 10 },
      ]);
    }
  });

  it('экспортирует автономный SVG с размерами в мм', () => {
    const svg = renderSchematicSvg(createSchematic());
    expect(svg).toContain('width="63.5mm"');
    expect(svg).toContain('height="50.8mm"');
    expect(svg).toContain('viewBox="0 0 63.5 50.8"');
    expect(svg).toContain('--pcb-layout');
  });

  it('строит G-code из того же SVG и оставляет разрыв у пина', () => {
    const schematic = sampleSchematic();
    const result = generateGcode(
      renderSchematicSvg(schematic),
      createDefaultGcodeSettings(),
    );
    expect(result.stats.passes).toBeGreaterThan(0);
    expect(result.code).toContain('G21');
    expect(result.code).toContain('G0 Z2.00');
    expect(result.warnings).toEqual([]);
  });

  it('округляет размеры SVG до сотых', () => {
    const schematic = createSchematic();
    schematic.elements = [{ kind: 'pin', id: 'pin', x: 1.2345, y: 2.3456 }];
    const svg = renderSchematicSvg(schematic);
    expect(svg).toContain('cx="1.23"');
    expect(svg).toContain('cy="2.35"');
    expect(svg).not.toContain('1.2345');
    expect(svg).not.toContain('2.3456');
  });

  it('исключает отключённый слой шелкографии из SVG и G-code', () => {
    const schematic = sampleSchematic();
    const layers = { layout: true, silkscreen: false };
    const svg = renderSchematicSvg(schematic, layers);
    expect(svg).toContain('<g id="layout">');
    expect(svg).not.toContain('<g id="silkscreen">');
    expect(svg).toContain('data-component-id="resistor-axial"');
    expect(renderSchematicArtwork(schematic, layers)).toContain(
      LAYOUT_LAYER_CLASS,
    );
    expect(renderSchematicArtwork(schematic, layers)).not.toContain(
      SILK_LAYER_CLASS,
    );
    const full = generateGcode(
      renderSchematicSvg(schematic),
      createDefaultGcodeSettings(),
    );
    const filtered = generateGcode(svg, createDefaultGcodeSettings());
    expect(filtered.stats.passes).toBeLessThan(full.stats.passes);
    expect(filtered.code).not.toContain('; Нет элементов для печати');
  });

  it('раскладывает компонент по слоям макета и шелкографии', () => {
    const schematic = createSchematic('Компонент');
    schematic.elements = [
      {
        kind: 'component',
        id: 'component',
        componentId: 'resistor-axial',
        x: 0,
        y: 0,
        rotationDeg: 0,
      },
    ];
    const layout = renderSchematicArtwork(schematic, {
      layout: true,
      silkscreen: false,
    });
    const silkscreen = renderSchematicArtwork(schematic, {
      layout: false,
      silkscreen: true,
    });
    expect(layout).toContain('data-component-id="resistor-axial"');
    expect(layout).toContain(LAYOUT_LAYER_CLASS);
    expect(layout).not.toContain(SILK_LAYER_CLASS);
    expect(silkscreen).toContain('data-component-id="resistor-axial"');
    expect(silkscreen).toContain(SILK_LAYER_CLASS);
    expect(silkscreen).not.toContain(LAYOUT_LAYER_CLASS);
  });

  it('оставляет пустой файл, если все слои отключены', () => {
    const svg = renderSchematicSvg(sampleSchematic(), {
      layout: false,
      silkscreen: false,
    });
    expect(svg).not.toContain('<g id="layout">');
    expect(svg).not.toContain('<g id="silkscreen">');
    const result = generateGcode(svg, createDefaultGcodeSettings());
    expect(result.stats.passes).toBe(0);
    expect(result.code).toContain('; Нет элементов для печати');
  });

  it('пустая схема не содержит фигур', () => {
    const parsed = parseSvgArtwork(renderSchematicSvg(createSchematic()));
    expect(parsed.jobs).toEqual([]);
  });
});
