/**
 * @fileoverview Состояние редактора: инструмент, выделение, история.
 */

import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

import { useSchematicsStore } from '@/entities/schematic/model/store';
import type {
  Schematic,
  SchematicElement,
  SchematicSettings,
} from '@/entities/schematic/model/types';

export type EditorTool =
  'select' | 'trace' | 'pin' | 'text' | 'jumper' | 'component';

const HISTORY_LIMIT = 50;

function cloneElements(
  elements: readonly SchematicElement[],
): SchematicElement[] {
  return JSON.parse(JSON.stringify(elements)) as SchematicElement[];
}

function sameElements(
  first: readonly SchematicElement[],
  second: readonly SchematicElement[],
): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

export const useEditorStore = defineStore('schematic-editor', () => {
  const schematicsStore = useSchematicsStore();

  const activeSchematicId = ref<string | null>(null);
  const tool = ref<EditorTool>('select');
  const armedComponentId = ref<string | null>(null);
  const selectedId = ref<string | null>(null);
  const undoStack = ref<SchematicElement[][]>([]);
  const redoStack = ref<SchematicElement[][]>([]);

  const activeSchematic = computed<Schematic | null>(() => {
    const id = activeSchematicId.value;
    return id ? (schematicsStore.getById(id) ?? null) : null;
  });

  const selectedElement = computed<SchematicElement | null>(() => {
    const id = selectedId.value;
    if (!id) {
      return null;
    }
    return (
      activeSchematic.value?.elements.find(element => element.id === id) ?? null
    );
  });

  const canUndo = computed(() => undoStack.value.length > 0);
  const canRedo = computed(() => redoStack.value.length > 0);

  function clearTransientState(): void {
    tool.value = 'select';
    armedComponentId.value = null;
    selectedId.value = null;
    undoStack.value = [];
    redoStack.value = [];
  }

  function activate(id: string): void {
    if (activeSchematicId.value !== id) {
      activeSchematicId.value = id;
      clearTransientState();
    }
  }

  function reset(): void {
    activeSchematicId.value = null;
    clearTransientState();
  }

  function setTool(next: EditorTool): void {
    tool.value = next;
    if (next !== 'component') {
      armedComponentId.value = null;
    }
  }

  function armComponent(componentId: string): void {
    if (tool.value === 'component' && armedComponentId.value === componentId) {
      tool.value = 'select';
      armedComponentId.value = null;
      return;
    }
    tool.value = 'component';
    armedComponentId.value = componentId;
  }

  function select(id: string | null): void {
    selectedId.value = id;
  }

  function clearSelection(): void {
    selectedId.value = null;
  }

  function captureElements(): SchematicElement[] {
    return cloneElements(activeSchematic.value?.elements ?? []);
  }

  function pushUndo(snapshot: SchematicElement[]): void {
    undoStack.value.push(snapshot);
    if (undoStack.value.length > HISTORY_LIMIT) {
      undoStack.value.shift();
    }
    redoStack.value = [];
  }

  function ensureSelection(elements: readonly SchematicElement[]): void {
    if (
      selectedId.value &&
      !elements.some(element => element.id === selectedId.value)
    ) {
      selectedId.value = null;
    }
  }

  function commitElements(
    mutator: (elements: SchematicElement[]) => SchematicElement[],
  ): void {
    const id = activeSchematicId.value;
    const schematic = id ? schematicsStore.getById(id) : undefined;
    if (!id || !schematic) {
      return;
    }
    const before = cloneElements(schematic.elements);
    const next = mutator(cloneElements(before));
    if (sameElements(before, next)) {
      return;
    }
    schematicsStore.applyChange(id, doc => {
      doc.elements = next;
    });
    pushUndo(before);
    ensureSelection(next);
  }

  function updateElementsLive(
    mutator: (elements: SchematicElement[]) => SchematicElement[],
  ): void {
    const id = activeSchematicId.value;
    if (!id || !schematicsStore.getById(id)) {
      return;
    }
    schematicsStore.applyChange(id, doc => {
      doc.elements = mutator(doc.elements);
    });
  }

  function beginInteraction(): SchematicElement[] {
    return captureElements();
  }

  function finishInteraction(before: SchematicElement[]): void {
    const current = activeSchematic.value?.elements ?? [];
    if (!sameElements(before, current)) {
      pushUndo(before);
    }
  }

  function addElement(element: SchematicElement, selectElement = true): void {
    commitElements(elements => [...elements, element]);
    if (selectElement) {
      selectedId.value = element.id;
    }
  }

  function removeElement(id: string): void {
    commitElements(elements => elements.filter(element => element.id !== id));
    if (selectedId.value === id) {
      selectedId.value = null;
    }
  }

  function replaceElement(updated: SchematicElement): void {
    commitElements(elements =>
      elements.map(element => (element.id === updated.id ? updated : element)),
    );
  }

  function deleteSelected(): void {
    if (selectedId.value) {
      removeElement(selectedId.value);
    }
  }

  function rotateSelected(): void {
    const selected = selectedElement.value;
    if (!selected) {
      return;
    }
    if (selected.kind === 'component' || selected.kind === 'text') {
      replaceElement({
        ...selected,
        rotationDeg: (((selected.rotationDeg + 90) % 360) + 360) % 360,
      });
    }
  }

  function updateSettings(patch: Partial<SchematicSettings>): void {
    const id = activeSchematicId.value;
    if (!id || !schematicsStore.getById(id)) {
      return;
    }
    schematicsStore.applyChange(id, doc => {
      Object.assign(doc.settings, patch);
    });
  }

  function undo(): void {
    const id = activeSchematicId.value;
    const previous = undoStack.value.pop();
    if (!id || !previous) {
      return;
    }
    const current = captureElements();
    redoStack.value.push(current);
    schematicsStore.applyChange(id, doc => {
      doc.elements = previous;
    });
    ensureSelection(previous);
  }

  function redo(): void {
    const id = activeSchematicId.value;
    const next = redoStack.value.pop();
    if (!id || !next) {
      return;
    }
    const current = captureElements();
    undoStack.value.push(current);
    schematicsStore.applyChange(id, doc => {
      doc.elements = next;
    });
    ensureSelection(next);
  }

  return {
    activeSchematicId,
    activeSchematic,
    tool,
    armedComponentId,
    selectedId,
    selectedElement,
    undoStack,
    redoStack,
    canUndo,
    canRedo,
    activate,
    reset,
    setTool,
    armComponent,
    select,
    clearSelection,
    captureElements,
    commitElements,
    updateElementsLive,
    beginInteraction,
    finishInteraction,
    addElement,
    removeElement,
    replaceElement,
    deleteSelected,
    rotateSelected,
    updateSettings,
    undo,
    redo,
  };
});
