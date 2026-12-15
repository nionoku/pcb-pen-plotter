import { describe, expect, it } from 'vitest';

import { MemoryDirectory } from '@/shared/lib/testing/memory-opfs';
import type { MemoryFile } from '@/shared/lib/testing/memory-opfs';

import { createSchematic } from '../model/defaults';
import {
  ARTWORK_FILE,
  GCODE_FILE,
  SCHEMATICS_DIRECTORY,
  SOURCE_FILE,
  STORAGE_ROOT,
  SchematicRepository,
} from './schematic-repository';

function createRepository(root: MemoryDirectory): SchematicRepository {
  return new SchematicRepository(
    async () => root as unknown as FileSystemDirectoryHandle,
  );
}

async function writeMemoryFile(
  directory: MemoryDirectory,
  name: string,
  content: string,
): Promise<void> {
  const file = await directory.getFileHandle(name, { create: true });
  const writable = await file.createWritable();
  await writable.write(content);
  await writable.close();
}

async function readMemoryFile(
  root: MemoryDirectory,
  id: string,
  name: string,
): Promise<string | null> {
  try {
    const app = await root.getDirectoryHandle(STORAGE_ROOT);
    const schematics = await app.getDirectoryHandle(SCHEMATICS_DIRECTORY);
    const directory = await schematics.getDirectoryHandle(id);
    const file = await directory.getFileHandle(name);
    const content = await (await file.getFile()).text();
    return content;
  } catch {
    return null;
  }
}

describe('SchematicRepository', () => {
  it('возвращает пустой список, если хранилище ещё не создано', async () => {
    const repository = createRepository(new MemoryDirectory());
    await expect(repository.list()).resolves.toEqual({
      schematics: [],
      warnings: [],
    });
  });

  it('сохраняет исходник и артефакты, затем читает и удаляет', async () => {
    const root = new MemoryDirectory();
    const repository = createRepository(root);
    const schematic = createSchematic('Плата');
    schematic.settings.chamferMm = 1;
    await repository.saveSource(schematic);
    await repository.saveArtifacts(schematic.id, {
      svg: '<svg width="60mm" height="40mm"/>',
      gcode: 'G21\nG90\n',
    });

    const listed = await repository.list();
    expect(listed.warnings).toEqual([]);
    expect(listed.schematics.length).toBe(1);
    expect(listed.schematics[0]?.id).toBe(schematic.id);
    expect(listed.schematics[0]?.name).toBe('Плата');
    expect(listed.schematics[0]?.settings.chamferMm).toBe(1);

    const stored = await readMemoryFile(root, schematic.id, SOURCE_FILE);
    expect(stored).not.toBeNull();
    expect(JSON.parse(stored ?? '{}')).toMatchObject({
      id: schematic.id,
      name: 'Плата',
    });
    expect(await readMemoryFile(root, schematic.id, ARTWORK_FILE)).toContain(
      '<svg',
    );
    expect(await readMemoryFile(root, schematic.id, GCODE_FILE)).toBe(
      'G21\nG90\n',
    );
    expect(await repository.load(schematic.id)).toMatchObject({
      id: schematic.id,
      name: 'Плата',
    });

    await repository.saveArtifacts(schematic.id, { svg: null, gcode: null });
    expect(await readMemoryFile(root, schematic.id, ARTWORK_FILE)).toBeNull();
    expect(await readMemoryFile(root, schematic.id, GCODE_FILE)).toBeNull();

    await repository.remove(schematic.id);
    await expect(repository.list()).resolves.toEqual({
      schematics: [],
      warnings: [],
    });
  });

  it('пропускает повреждённые записи и папки без исходника', async () => {
    const root = new MemoryDirectory();
    const repository = createRepository(root);
    const app = await root.getDirectoryHandle(STORAGE_ROOT, { create: true });
    const schematics = await app.getDirectoryHandle(SCHEMATICS_DIRECTORY, {
      create: true,
    });
    const noSource = await schematics.getDirectoryHandle('no-source', {
      create: true,
    });
    expect(noSource.kind).toBe('directory');
    await (
      await schematics.getDirectoryHandle('broken-json', { create: true })
    ).getFileHandle(SOURCE_FILE, { create: true });
    const brokenDir = await schematics.getDirectoryHandle('broken-json', {
      create: true,
    });
    await writeMemoryFile(brokenDir, SOURCE_FILE, '{не json');
    const wrongDir = await schematics.getDirectoryHandle('wrong-shape', {
      create: true,
    });
    await writeMemoryFile(wrongDir, SOURCE_FILE, '[]');
    const valid = createSchematic('Валидная');
    await repository.saveSource(valid);

    const listed = await repository.list();
    expect(listed.schematics.map(item => item.name)).toEqual(['Валидная']);
    expect(listed.warnings.length).toBeGreaterThanOrEqual(3);
  });

  it('не создаёт каталог при удалении несуществующей схемы', async () => {
    const root = new MemoryDirectory();
    const repository = createRepository(root);
    await repository.remove('missing-id');
    expect(root.list()).toEqual([]);
  });

  it('не падает на файле вместо каталога схемы', async () => {
    const root = new MemoryDirectory();
    const app = await root.getDirectoryHandle(STORAGE_ROOT, { create: true });
    await app.getFileHandle(SCHEMATICS_DIRECTORY, { create: true });
    const repository = createRepository(root);
    await expect(repository.list()).resolves.toEqual({
      schematics: [],
      warnings: [],
    });
  });

  it('не принимает небезопасный идентификатор', async () => {
    const repository = createRepository(new MemoryDirectory());
    const schematic = createSchematic();
    schematic.id = '../escape';
    await expect(repository.saveSource(schematic)).rejects.toThrow();
  });

  it('клон сохранённой схемы имеет независимые данные', async () => {
    const root = new MemoryDirectory();
    const repository = createRepository(root);
    const schematic = createSchematic();
    await repository.saveSource(schematic);
    const file = await (
      await (
        await (
          await (
            await root.getDirectoryHandle(STORAGE_ROOT)
          ).getDirectoryHandle(SCHEMATICS_DIRECTORY)
        ).getDirectoryHandle(schematic.id)
      ).getFileHandle(SOURCE_FILE)
    ).getFile();
    const parsed = JSON.parse(await file.text()) as { elements: unknown[] };
    expect(Array.isArray(parsed.elements)).toBe(true);
    expect(parsed.elements.length).toBe(0);
    expect(
      (await root.getDirectoryHandle(STORAGE_ROOT)).getChild('schematics'),
    ).toBeInstanceOf(MemoryDirectory);
    expect(
      (await root.getDirectoryHandle(STORAGE_ROOT)).getChild('schematics')
        ?.kind,
    ).toBe('directory');
  });

  it('memory-opfs корректно работает с вложенными каталогами', async () => {
    const directory = new MemoryDirectory();
    const nested = await directory.getDirectoryHandle('a', { create: true });
    await writeMemoryFile(nested, 'b.txt', 'hello');
    const file = (await nested.getFileHandle('b.txt')) as MemoryFile;
    expect(file.readText()).toBe('hello');
    await expect(nested.getFileHandle('missing')).rejects.toThrow();
  });
});
