import { describe, expect, it } from 'vitest';
import { unzipSync } from 'fflate';

import { createSchematic } from '@/entities/schematic/model/defaults';

import { buildSchematicsArchive } from './export-schematics';

describe('buildSchematicsArchive', () => {
  it('упаковывает SVG всех схем в ZIP', () => {
    const first = createSchematic('Первая');
    const second = createSchematic('Вторая');
    second.elements = [{ kind: 'pin', id: 'pin', x: 10, y: 10 }];

    const archive = buildSchematicsArchive([first, second]);
    expect(archive.fileName).toBe('layouts.zip');

    const files = unzipSync(archive.bytes);
    expect(Object.keys(files).sort()).toEqual(['Вторая.svg', 'Первая.svg']);
    const firstSvg = new TextDecoder().decode(files['Первая.svg']);
    const secondSvg = new TextDecoder().decode(files['Вторая.svg']);
    expect(firstSvg).toContain('<svg');
    expect(firstSvg).toContain('width="63.5mm"');
    expect(secondSvg).toContain('<circle');
  });

  it('разводит файлы с одинаковыми именами', () => {
    const schematics = [
      createSchematic('Плата'),
      createSchematic('Плата'),
      createSchematic('плата.svg'),
    ];
    const files = unzipSync(buildSchematicsArchive(schematics).bytes);
    expect(Object.keys(files).sort()).toEqual([
      'Плата-2.svg',
      'Плата.svg',
      'плата-3.svg',
    ]);
  });

  it('отклоняет пустой список схем', () => {
    expect(() => buildSchematicsArchive([])).toThrow('Нет схем');
  });
});
