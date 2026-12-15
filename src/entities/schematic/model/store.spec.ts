import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockRepository = vi.hoisted(() => ({
  list: vi.fn(),
  load: vi.fn(),
  saveSource: vi.fn(),
  saveArtifacts: vi.fn(),
  remove: vi.fn(),
}));

vi.mock('@/entities/schematic/api/schematic-repository', () => ({
  schematicRepository: mockRepository,
}));

import { createSchematic } from './defaults';
import { useSchematicsStore } from './store';

function setupStore(): ReturnType<typeof useSchematicsStore> {
  setActivePinia(createPinia());
  return useSchematicsStore();
}

beforeEach(() => {
  vi.useFakeTimers();
  mockRepository.list.mockReset();
  mockRepository.saveSource.mockReset();
  mockRepository.saveArtifacts.mockReset();
  mockRepository.remove.mockReset();
  mockRepository.list.mockResolvedValue({ schematics: [], warnings: [] });
  mockRepository.saveSource.mockResolvedValue(undefined);
  mockRepository.saveArtifacts.mockResolvedValue(undefined);
  mockRepository.remove.mockResolvedValue(undefined);
  mockRepository.load.mockResolvedValue(null);
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('useSchematicsStore', () => {
  it('загружает список и сообщает статус', async () => {
    const store = setupStore();
    const schematic = createSchematic('Готовая');
    mockRepository.list.mockResolvedValue({
      schematics: [schematic],
      warnings: ['warn'],
    });
    await store.loadAll();
    expect(store.status).toBe('ready');
    expect(store.schematics).toHaveLength(1);
    expect(store.sortedSchematics[0]?.name).toBe('Готовая');
    expect(store.loadWarnings).toEqual(['warn']);
  });

  it('показывает ошибку загрузки', async () => {
    const store = setupStore();
    mockRepository.list.mockRejectedValue(new Error('нет доступа'));
    await store.loadAll();
    expect(store.status).toBe('error');
    expect(store.loadError).toContain('нет доступа');
  });

  it('создаёт схему и сразу сохраняет исходник и артефакты', async () => {
    const store = setupStore();
    await store.loadAll();
    const created = await store.createNewSchematic('Новая');
    expect(store.getById(created.id)?.name).toBe('Новая');
    expect(mockRepository.saveSource).toHaveBeenCalledTimes(1);
    expect(mockRepository.saveArtifacts).toHaveBeenCalledTimes(1);
    expect(mockRepository.saveArtifacts.mock.calls[0]?.[1]).toMatchObject({
      svg: expect.stringContaining('<svg'),
      gcode: expect.stringContaining('G21'),
    });
  });

  it('учитывает выбранные слои в сохраняемом G-code', async () => {
    const store = setupStore();
    await store.loadAll();
    const created = await store.createNewSchematic('Слои');
    mockRepository.saveArtifacts.mockClear();
    store.applyChange(created.id, schematic => {
      schematic.elements = [
        {
          kind: 'jumper',
          id: 'jumper',
          from: { x: 1, y: 1 },
          to: { x: 10, y: 1 },
        },
      ];
      schematic.gcode.layers = {
        layout: true,
        silkscreen: false,
      };
    });
    await vi.advanceTimersByTimeAsync(800);
    const artifacts = mockRepository.saveArtifacts.mock.calls.at(-1)?.[1];
    expect(artifacts).toMatchObject({
      svg: expect.stringContaining('id="silkscreen"'),
      gcode: expect.stringContaining('; Нет элементов для печати'),
    });
  });

  it('откладывает сохранение изменений и сбрасывает его через flushSaves', async () => {
    const store = setupStore();
    await store.loadAll();
    const created = await store.createNewSchematic('Черновик');
    mockRepository.saveSource.mockClear();
    mockRepository.saveArtifacts.mockClear();
    store.applyChange(created.id, schematic => {
      schematic.name = 'Изменено';
    });
    expect(mockRepository.saveSource).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(300);
    expect(mockRepository.saveSource).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(500);
    expect(mockRepository.saveArtifacts).toHaveBeenCalledTimes(1);
    expect(store.getById(created.id)?.name).toBe('Изменено');
  });

  it('flushSaves сохраняет немедленно и отменяет таймеры', async () => {
    const store = setupStore();
    await store.loadAll();
    const created = await store.createNewSchematic('Черновик');
    mockRepository.saveSource.mockClear();
    mockRepository.saveArtifacts.mockClear();
    store.applyChange(created.id, schematic => {
      schematic.name = 'Срочно';
    });
    await store.flushSaves();
    expect(mockRepository.saveSource).toHaveBeenCalledTimes(1);
    expect(mockRepository.saveArtifacts).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(mockRepository.saveSource).toHaveBeenCalledTimes(1);
  });

  it('дублирует и удаляет схемы', async () => {
    const store = setupStore();
    await store.loadAll();
    const created = await store.createNewSchematic('Оригинал');
    const copy = await store.duplicateSchematic(created.id);
    expect(copy).not.toBeNull();
    expect(copy?.id).not.toBe(created.id);
    expect(copy?.name).toContain('копия');
    expect(store.schematics).toHaveLength(2);
    await store.removeSchematic(created.id);
    expect(store.getById(created.id)).toBeUndefined();
    expect(mockRepository.remove).toHaveBeenCalledWith(created.id);
  });

  it('оставляет схему при ошибке удаления', async () => {
    const store = setupStore();
    await store.loadAll();
    const created = await store.createNewSchematic('Схема');
    mockRepository.remove.mockRejectedValue(new Error('диск'));
    await expect(store.removeSchematic(created.id)).rejects.toThrow('диск');
    expect(store.getById(created.id)).toBeDefined();
    expect(store.saveError).toContain('диск');
  });

  it('сообщает об ошибке сохранения, но не теряет схему', async () => {
    const store = setupStore();
    await store.loadAll();
    mockRepository.saveSource.mockRejectedValue(new Error('диск заполнен'));
    const created = await store.createNewSchematic('Неудача');
    expect(store.getById(created.id)).toBeDefined();
    expect(store.saveError).toContain('диск заполнен');
    expect(store.saveState).toBe('error');
  });

  it('при загрузке подключает существующие трассы к пинам на линии', async () => {
    const store = setupStore();
    const schematic = createSchematic('Миграция');
    schematic.elements = [
      {
        kind: 'trace',
        id: 'trace',
        points: [
          { x: 0, y: 0 },
          { x: 20, y: 0 },
        ],
      },
      { kind: 'pin', id: 'pin', x: 10, y: 0 },
    ];
    mockRepository.list.mockResolvedValue({
      schematics: [schematic],
      warnings: [],
    });
    await store.loadAll();
    const loaded = store.getById(schematic.id);
    const traces = loaded?.elements.filter(element => element.kind === 'trace');
    expect(traces).toHaveLength(2);
    if (!traces) {
      return;
    }
    expect(traces[0]?.endAttachment).toEqual({
      kind: 'pin',
      elementId: 'pin',
    });
    expect(traces[1]?.startAttachment).toEqual({
      kind: 'pin',
      elementId: 'pin',
    });
  });

  it('переименовывает и обновляет дату изменения', async () => {
    const store = setupStore();
    await store.loadAll();
    const created = await store.createNewSchematic('Старое');
    const before = created.updatedAt;
    vi.setSystemTime(new Date('2030-01-01T00:00:00.000Z'));
    store.renameSchematic(created.id, '  Новое имя  ');
    expect(store.getById(created.id)?.name).toBe('Новое имя');
    expect(store.getById(created.id)?.updatedAt).not.toBe(before);
    store.renameSchematic(created.id, '   ');
    expect(store.getById(created.id)?.name).toBe('Без названия');
  });
});
