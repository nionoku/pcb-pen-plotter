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

import { projectComponentPins } from '@/entities/component/lib/pin-projection';
import { getComponent } from '@/entities/component/model/registry';
import { useSchematicsStore } from '@/entities/schematic/model/store';
import type {
  PinElement,
  SchematicElement,
  TraceElement,
} from '@/entities/schematic/model/types';

import { getSchematicBounds } from './element-geometry';
import { useEditorStore } from './editor-store';

function traceElements(elements: SchematicElement[]): TraceElement[] {
  return elements.filter(
    (element): element is TraceElement => element.kind === 'trace',
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  mockRepository.list.mockReset();
  mockRepository.list.mockResolvedValue({ schematics: [], warnings: [] });
  mockRepository.load.mockReset();
  mockRepository.load.mockResolvedValue(null);
  mockRepository.saveSource.mockReset();
  mockRepository.saveSource.mockResolvedValue(undefined);
  mockRepository.saveArtifacts.mockReset();
  mockRepository.saveArtifacts.mockResolvedValue(undefined);
  mockRepository.remove.mockReset();
  mockRepository.remove.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('editor store component rotation', () => {
  it('после поворота возвращает первый вывод на сетку', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic('Поворот');
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.updateSettings({ gridMm: 2.54 });
    editor.addElement({
      kind: 'component',
      id: 'component',
      componentId: 'resistor-axial',
      x: 19.2,
      y: 8.8,
      rotationDeg: 0,
    });
    editor.rotateSelected();

    const updated = schematics
      .getById(created.id)
      ?.elements.find(element => element.kind === 'component');
    expect(updated).toMatchObject({
      rotationDeg: 45,
      x: 18.032,
      y: 10.012,
    });
    const definition = getComponent('resistor-axial');
    expect(updated?.kind).toBe('component');
    if (updated?.kind !== 'component' || !definition) {
      return;
    }
    const firstPin = projectComponentPins(definition, updated)[0];
    expect(firstPin?.world).toEqual({ x: 20.32, y: 7.62 });
  });

  it('через setSelectedRotation сохраняет историю отмены', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic('Поворот');
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.addElement({
      kind: 'component',
      id: 'component',
      componentId: 'resistor-axial',
      x: 19.2,
      y: 8.8,
      rotationDeg: 0,
    });
    editor.setSelectedRotation(180);
    expect(editor.undoStack.length).toBeGreaterThan(0);
    editor.undo();
    const restored = schematics
      .getById(created.id)
      ?.elements.find(element => element.kind === 'component');
    expect(restored).toMatchObject({
      rotationDeg: 0,
      x: 19.2,
      y: 8.8,
    });
  });
});

describe('editor store connections', () => {
  it('привязывает конец новой линии к пину и ведёт его за пином', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic('Привязка');
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.addConnectedPin({ kind: 'pin', id: 'pin', x: 10, y: 0 });
    editor.addConnectedTrace({
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
    });
    let elements = schematics.getById(created.id)?.elements ?? [];
    let trace = traceElements(elements)[0];
    expect(trace?.endAttachment).toEqual({
      kind: 'pin',
      elementId: 'pin',
    });
    const pin = elements.find(
      (element): element is PinElement => element.kind === 'pin',
    );
    expect(pin).toBeDefined();
    if (!pin) {
      return;
    }
    editor.replaceElement({ ...pin, x: 10, y: 5 });
    elements = schematics.getById(created.id)?.elements ?? [];
    trace = traceElements(elements)[0];
    expect(trace?.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
    ]);
  });

  it('при повторном выравнивании выбирает зеркальный маршрут', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic(
      'Зеркальное выравнивание',
    );
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.addConnectedTrace({
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 5 },
      ],
    });
    editor.alignSelectedTrace();
    let trace = traceElements(
      schematics.getById(created.id)?.elements ?? [],
    )[0];
    expect(trace?.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
    ]);
    expect(trace?.alignment?.mirrored).toBe(false);

    editor.alignSelectedTrace();
    trace = traceElements(schematics.getById(created.id)?.elements ?? [])[0];
    expect(trace?.points).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 5 },
      { x: 10, y: 5 },
    ]);
    expect(trace?.alignment?.mirrored).toBe(true);
  });

  it('сохраняет переключение выравнивания у привязанной линии', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic(
      'Привязанное выравнивание',
    );
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.addConnectedPin({ kind: 'pin', id: 'start', x: 0, y: 0 });
    editor.addConnectedPin({ kind: 'pin', id: 'end', x: 10, y: 5 });
    editor.addConnectedTrace({
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 5 },
      ],
    });
    editor.alignSelectedTrace();
    editor.alignSelectedTrace();
    const trace = traceElements(
      schematics.getById(created.id)?.elements ?? [],
    )[0];
    expect(trace?.points).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 5 },
      { x: 10, y: 5 },
    ]);
    expect(trace?.alignment?.mirrored).toBe(true);
  });

  it('сохраняет индивидуальную ширину линии при делении пином', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic('Ширина при делении');
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.addConnectedTrace({
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 0 },
        { x: 20, y: 0 },
      ],
      widthMm: 2.5,
    });
    editor.addConnectedPin({ kind: 'pin', id: 'pin', x: 10, y: 0 });
    const elements = schematics.getById(created.id)?.elements ?? [];
    expect(traceElements(elements).map(trace => trace.widthMm)).toEqual([
      2.5, 2.5,
    ]);
  });

  it('удаляет точки, к которым привязалась новая линия', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic('Точки');
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.addElement({ kind: 'dot', id: 'dot-start', x: 0, y: 0 });
    editor.addElement({ kind: 'dot', id: 'dot-end', x: 10, y: 0 });
    editor.addElement({ kind: 'dot', id: 'dot-other', x: 5, y: 5 });
    editor.addConnectedTrace({
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
    });
    let elements = schematics.getById(created.id)?.elements ?? [];
    expect(elements.filter(element => element.kind === 'dot')).toEqual([
      { kind: 'dot', id: 'dot-other', x: 5, y: 5 },
    ]);
    expect(traceElements(elements)).toHaveLength(1);

    editor.undo();
    elements = schematics.getById(created.id)?.elements ?? [];
    expect(elements.filter(element => element.kind === 'dot')).toHaveLength(3);
    expect(traceElements(elements)).toHaveLength(0);
  });

  it('выравнивает выбранную диагональную линию и отменяет выравнивание', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic('Выравнивание');
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.addConnectedTrace({
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 5 },
      ],
    });
    editor.alignSelectedTrace();
    let elements = schematics.getById(created.id)?.elements ?? [];
    expect(traceElements(elements)[0]?.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
    ]);
    expect(editor.undoStack.length).toBeGreaterThan(0);
    editor.undo();
    elements = schematics.getById(created.id)?.elements ?? [];
    expect(traceElements(elements)[0]?.points).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 5 },
    ]);
  });

  it('делит линию новым пином и перестраивает обе части', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic('Разрез');
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.addConnectedTrace({
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 0 },
        { x: 20, y: 0 },
      ],
    });
    editor.addConnectedPin({ kind: 'pin', id: 'pin', x: 10, y: 0 });
    let elements = schematics.getById(created.id)?.elements ?? [];
    expect(traceElements(elements)).toHaveLength(2);
    const pin = elements.find(
      (element): element is PinElement => element.kind === 'pin',
    );
    expect(pin).toBeDefined();
    if (!pin) {
      return;
    }
    editor.replaceElement({ ...pin, x: 10, y: 5 });
    elements = schematics.getById(created.id)?.elements ?? [];
    const traces = traceElements(elements);
    expect(traces).toHaveLength(2);
    expect(traces.map(trace => trace.points)).toEqual([
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 5 },
      ],
      [
        { x: 10, y: 5 },
        { x: 10, y: 0 },
        { x: 20, y: 0 },
      ],
    ]);
  });

  it('ведёт привязанную линию за поворотом компонента', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic('Поворот привязки');
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.updateSettings({ gridMm: 2.54 });
    editor.addConnectedTrace({
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 10 },
        { x: 20, y: 10 },
      ],
    });
    editor.addConnectedComponent({
      kind: 'component',
      id: 'component',
      componentId: 'resistor-axial',
      x: 19.2,
      y: 8.8,
      rotationDeg: 0,
    });
    editor.rotateSelected();
    const elements = schematics.getById(created.id)?.elements ?? [];
    const component = elements.find(element => element.kind === 'component');
    const trace = traceElements(elements)[0];
    expect(component).toMatchObject({
      rotationDeg: 45,
      x: 18.032,
      y: 10.012,
    });
    if (!component || component.kind !== 'component') {
      return;
    }
    const definition = getComponent('resistor-axial');
    const firstPin = definition
      ? projectComponentPins(definition, component)[0]
      : undefined;
    expect(trace?.points[trace.points.length - 1]).toEqual(firstPin?.world);
    expect(trace?.endAttachment).toEqual({
      kind: 'component-pin',
      componentId: 'component',
      pinId: '1',
    });
  });

  it('привязывает трассу к выводу размещённого компонента', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic('Компонент');
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.updateSettings({ gridMm: 2.54 });
    editor.addConnectedTrace({
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 0, y: 10 },
        { x: 20, y: 10 },
      ],
    });
    editor.addConnectedComponent({
      kind: 'component',
      id: 'component',
      componentId: 'resistor-axial',
      x: 19.2,
      y: 8.8,
      rotationDeg: 0,
    });
    let elements = schematics.getById(created.id)?.elements ?? [];
    let trace = traceElements(elements)[0];
    expect(trace?.endAttachment).toEqual({
      kind: 'component-pin',
      componentId: 'component',
      pinId: '1',
    });
    editor.replaceElement({
      kind: 'component',
      id: 'component',
      componentId: 'resistor-axial',
      x: 21.2,
      y: 9.8,
      rotationDeg: 0,
    });
    elements = schematics.getById(created.id)?.elements ?? [];
    trace = traceElements(elements)[0];
    expect(trace?.points[trace.points.length - 1]).toEqual({ x: 22, y: 11 });
  });
});

describe('editor store routing check', () => {
  it('выполняет проверку по запросу и сбрасывает результат при изменении', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic('Проверка');
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.addElement({ kind: 'pin', id: 'a', x: 0, y: 5 });
    editor.addElement({ kind: 'pin', id: 'b', x: 10, y: 5 });
    editor.addElement({ kind: 'pin', id: 'c', x: 5, y: 0 });
    editor.addElement({ kind: 'pin', id: 'd', x: 5, y: 10 });
    editor.addElement({
      kind: 'trace',
      id: 'horizontal',
      points: [
        { x: 0, y: 5 },
        { x: 10, y: 5 },
      ],
    });
    editor.addElement({
      kind: 'trace',
      id: 'vertical',
      points: [
        { x: 5, y: 0 },
        { x: 5, y: 10 },
      ],
    });

    expect(editor.routingChecked).toBe(false);
    editor.checkRouting();
    expect(editor.routingChecked).toBe(true);
    expect(editor.routingIssues).toHaveLength(1);
    expect([...editor.routingIssueTraceIds].sort()).toEqual([
      'horizontal',
      'vertical',
    ]);

    editor.replaceElement({ kind: 'pin', id: 'a', x: 0, y: 6 });
    expect(editor.routingChecked).toBe(false);
    expect(editor.routingIssues).toEqual([]);
    expect(editor.routingIssueTraceIds.size).toBe(0);
  });
});

describe('editor store centering', () => {
  it('размещает все элементы по центру макета', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic('Центр');
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.updateSettings({ widthMm: 60, heightMm: 40 });
    editor.addElement({
      kind: 'trace',
      id: 'trace',
      points: [
        { x: 10, y: 10 },
        { x: 20, y: 10 },
      ],
    });
    editor.addElement({ kind: 'pin', id: 'pin', x: 5, y: 5 });
    editor.placeSchematicInCenter();
    const centered = editor.activeSchematic;
    expect(centered).not.toBeNull();
    if (!centered) {
      return;
    }
    const bounds = getSchematicBounds(centered);
    expect(bounds).not.toBeNull();
    if (!bounds) {
      return;
    }
    expect((bounds.minX + bounds.maxX) / 2).toBeCloseTo(30, 5);
    expect((bounds.minY + bounds.maxY) / 2).toBeCloseTo(20, 5);
    const trace = centered.elements.find(element => element.id === 'trace');
    expect(trace?.kind === 'trace' ? trace.points : []).toEqual([
      { x: 27.65, y: 22.65 },
      { x: 37.65, y: 22.65 },
    ]);
    expect(centered.elements[1]).toMatchObject({
      id: 'pin',
      x: 22.65,
      y: 17.65,
    });

    editor.undo();
    const restored = editor.activeSchematic;
    const restoredTrace = restored?.elements.find(
      element => element.id === 'trace',
    );
    expect(
      restoredTrace?.kind === 'trace' ? restoredTrace.points[0] : null,
    ).toEqual({ x: 10, y: 10 });
  });
});

describe('editor store groups', () => {
  it('создаёт группу, назначает элементы и очищает привязку при удалении', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic('Группы');
    const editor = useEditorStore();
    editor.activate(created.id);
    const groupId = editor.addGroup('Питание', 'blue');
    expect(editor.activeSchematic?.groups[0]).toMatchObject({
      name: 'Питание',
      color: 'blue',
    });
    editor.addElement({ kind: 'pin', id: 'pin', x: 10, y: 10 });
    editor.setElementGroup('pin', groupId);
    editor.updateGroup({ id: groupId, name: 'Питание 3.3 В', color: 'red' });

    expect(editor.activeSchematic?.groups).toEqual([
      { id: groupId, name: 'Питание 3.3 В', color: 'red' },
    ]);
    expect(editor.activeSchematic?.elements[0]).toMatchObject({
      id: 'pin',
      groupId,
    });

    editor.removeGroup(groupId);
    expect(editor.activeSchematic?.groups).toEqual([]);
    expect(editor.activeSchematic?.elements[0]?.groupId).toBeUndefined();

    editor.undo();
    expect(editor.activeSchematic?.groups).toHaveLength(1);
    expect(editor.activeSchematic?.elements[0]?.groupId).toBe(groupId);
  });

  it('отменяет создание группы', async () => {
    setActivePinia(createPinia());
    const schematics = useSchematicsStore();
    await schematics.loadAll();
    const created = await schematics.createNewSchematic('Группы');
    const editor = useEditorStore();
    editor.activate(created.id);
    editor.addGroup('Группа');
    editor.undo();
    expect(editor.activeSchematic?.groups).toEqual([]);
    editor.redo();
    expect(editor.activeSchematic?.groups).toHaveLength(1);
  });
});
