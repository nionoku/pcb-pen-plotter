/**
 * @fileoverview Состояние редактора: инструмент, выделение, история.
 */

import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

import { projectComponentPins } from '@/entities/component/lib/pin-projection';
import { getComponent } from '@/entities/component/model/registry';
import { useSchematicsStore } from '@/entities/schematic/model/store';
import { toggleTraceAlignment } from '@/entities/schematic/model/trace-align';
import { validateTraceRouting } from '@/entities/schematic/model/trace-routing';
import type { TraceRoutingIssue } from '@/entities/schematic/model/trace-routing';
import { simplifyTrace } from '@/entities/schematic/model/trace-attachments';
import {
  collectPinTargets,
  connectTargetsToTraces,
  connectTraceToTargets,
} from '@/entities/schematic/model/trace-connections';
import type { ElementColor } from '@/entities/schematic/model/element-colors';
import { createId } from '@/shared/lib/id';
import type {
  ComponentElement,
  DotElement,
  PinElement,
  Schematic,
  SchematicElement,
  SchematicGroup,
  SchematicSettings,
  TraceElement,
} from '@/entities/schematic/model/types';

import { distance } from '@/shared/lib/geometry';

import { getSchematicBounds, translateElement } from './element-geometry';
import { snapToGrid } from './snapping';

export type EditorTool =
  'select' | 'trace' | 'pin' | 'dot' | 'text' | 'jumper' | 'component';

const HISTORY_LIMIT = 50;
const DOT_CONNECTION_TOLERANCE_MM = 0.01;

export interface EditorSnapshot {
  elements: SchematicElement[];
  groups: SchematicGroup[];
}

function cloneElements(
  elements: readonly SchematicElement[],
): SchematicElement[] {
  return JSON.parse(JSON.stringify(elements)) as SchematicElement[];
}

function cloneGroups(groups: readonly SchematicGroup[]): SchematicGroup[] {
  return JSON.parse(JSON.stringify(groups)) as SchematicGroup[];
}

export const useEditorStore = defineStore('schematic-editor', () => {
  const schematicsStore = useSchematicsStore();

  const activeSchematicId = ref<string | null>(null);
  const tool = ref<EditorTool>('select');
  const armedComponentId = ref<string | null>(null);
  const selectedId = ref<string | null>(null);
  const undoStack = ref<EditorSnapshot[]>([]);
  const redoStack = ref<EditorSnapshot[]>([]);
  const routingIssues = ref<TraceRoutingIssue[]>([]);
  const routingChecked = ref(false);
  const routingIssueTraceIds = computed(() => {
    const ids = new Set<string>();
    for (const issue of routingIssues.value) {
      if (issue.kind === 'crossing') {
        ids.add(issue.traceIds[0]);
        ids.add(issue.traceIds[1]);
      } else {
        ids.add(issue.traceId);
      }
    }
    return ids;
  });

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

  function clearRoutingCheck(): void {
    routingIssues.value = [];
    routingChecked.value = false;
  }

  function clearTransientState(): void {
    clearRoutingCheck();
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

  function checkRouting(): void {
    const current = activeSchematic.value;
    routingIssues.value = current ? validateTraceRouting(current) : [];
    routingChecked.value = true;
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

  function captureSnapshot(): EditorSnapshot {
    return {
      elements: cloneElements(activeSchematic.value?.elements ?? []),
      groups: cloneGroups(activeSchematic.value?.groups ?? []),
    };
  }

  function sameSnapshot(
    first: EditorSnapshot,
    second: EditorSnapshot,
  ): boolean {
    return (
      JSON.stringify(first.groups) === JSON.stringify(second.groups) &&
      JSON.stringify(first.elements) === JSON.stringify(second.elements)
    );
  }

  function pushUndo(snapshot: EditorSnapshot): void {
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

  function commitSchematic(mutator: (snapshot: EditorSnapshot) => void): void {
    const id = activeSchematicId.value;
    const schematic = id ? schematicsStore.getById(id) : undefined;
    if (!id || !schematic) {
      return;
    }
    const before = captureSnapshot();
    const next: EditorSnapshot = {
      elements: cloneElements(before.elements),
      groups: cloneGroups(before.groups),
    };
    mutator(next);
    if (sameSnapshot(before, next)) {
      return;
    }
    schematicsStore.applyChange(id, doc => {
      doc.elements = next.elements;
      doc.groups = next.groups;
    });
    clearRoutingCheck();
    pushUndo(before);
    ensureSelection(next.elements);
  }

  function commitElements(
    mutator: (elements: SchematicElement[]) => SchematicElement[],
  ): void {
    commitSchematic(snapshot => {
      snapshot.elements = mutator(snapshot.elements);
    });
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
    clearRoutingCheck();
  }

  function beginInteraction(): EditorSnapshot {
    return captureSnapshot();
  }

  function finishInteraction(before: EditorSnapshot): void {
    if (!sameSnapshot(before, captureSnapshot())) {
      pushUndo(before);
    }
  }

  function addGroup(name: string, color?: ElementColor): string {
    const group: SchematicGroup = { id: createId(), name };
    if (color) {
      group.color = color;
    }
    commitSchematic(snapshot => {
      snapshot.groups.push(group);
    });
    return group.id;
  }

  function updateGroup(group: SchematicGroup): void {
    commitSchematic(snapshot => {
      snapshot.groups = snapshot.groups.map(candidate =>
        candidate.id === group.id ? { ...group } : candidate,
      );
    });
  }

  function removeGroup(groupId: string): void {
    commitSchematic(snapshot => {
      snapshot.groups = snapshot.groups.filter(group => group.id !== groupId);
      snapshot.elements = snapshot.elements.map(element => {
        if (element.groupId !== groupId) {
          return element;
        }
        const updated = { ...element };
        delete updated.groupId;
        return updated;
      });
    });
  }

  function setElementGroup(elementId: string, groupId: string | null): void {
    const groups = activeSchematic.value?.groups ?? [];
    if (groupId && !groups.some(group => group.id === groupId)) {
      return;
    }
    commitElements(elements =>
      elements.map(element => {
        if (element.id !== elementId) {
          return element;
        }
        const updated = { ...element };
        if (groupId) {
          updated.groupId = groupId;
        } else {
          delete updated.groupId;
        }
        return updated;
      }),
    );
  }

  function addElement(element: SchematicElement, selectElement = true): void {
    commitElements(elements => [...elements, element]);
    if (selectElement) {
      selectedId.value = element.id;
    }
  }

  function addConnectedTrace(trace: TraceElement): void {
    const id = activeSchematicId.value;
    const schematic = id ? schematicsStore.getById(id) : undefined;
    if (!id || !schematic) {
      return;
    }
    const pieces = connectTraceToTargets(
      simplifyTrace(trace),
      collectPinTargets(schematic.elements),
      schematic.settings.chamferMm,
    );
    const usedDotIds = new Set(
      schematic.elements
        .filter((element): element is DotElement => element.kind === 'dot')
        .filter(element =>
          trace.points.some(
            point =>
              distance(point, { x: element.x, y: element.y }) <=
              DOT_CONNECTION_TOLERANCE_MM,
          ),
        )
        .map(element => element.id),
    );
    commitElements(elements => [
      ...elements.filter(element => !usedDotIds.has(element.id)),
      ...pieces,
    ]);
    selectedId.value = pieces[0]?.id ?? null;
  }

  function addConnectedPin(pin: PinElement): void {
    const id = activeSchematicId.value;
    const schematic = id ? schematicsStore.getById(id) : undefined;
    if (!id || !schematic) {
      return;
    }
    const targets = collectPinTargets([pin]);
    const chamferMm = schematic.settings.chamferMm;
    commitElements(elements => {
      const connected = connectTargetsToTraces(targets, elements, chamferMm);
      return [...connected, pin];
    });
    selectedId.value = pin.id;
  }

  function addConnectedComponent(component: ComponentElement): void {
    const id = activeSchematicId.value;
    const schematic = id ? schematicsStore.getById(id) : undefined;
    if (!id || !schematic) {
      return;
    }
    const targets = collectPinTargets([component]);
    const chamferMm = schematic.settings.chamferMm;
    commitElements(elements => {
      const connected = connectTargetsToTraces(targets, elements, chamferMm);
      return [...connected, component];
    });
    selectedId.value = component.id;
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

  function rotatedElement(
    element: SchematicElement,
    rotationDeg: number,
  ): SchematicElement {
    if (element.kind !== 'component' && element.kind !== 'text') {
      return element;
    }
    const normalized = ((rotationDeg % 360) + 360) % 360;
    const rotated = { ...element, rotationDeg: normalized };
    if (rotated.kind !== 'component') {
      return rotated;
    }
    const schematic = activeSchematic.value;
    const definition = getComponent(rotated.componentId);
    if (
      !schematic ||
      !definition ||
      !schematic.settings.snapToGrid ||
      !schematic.settings.gridMm
    ) {
      return rotated;
    }
    const firstPin = projectComponentPins(definition, rotated)[0];
    if (!firstPin) {
      return rotated;
    }
    const snapped = snapToGrid(firstPin.world, schematic.settings.gridMm);
    const dx = snapped.x - firstPin.world.x;
    const dy = snapped.y - firstPin.world.y;
    if (dx === 0 && dy === 0) {
      return rotated;
    }
    return { ...rotated, x: rotated.x + dx, y: rotated.y + dy };
  }

  function rotateSelected(degree: number = 45): void {
    const selected = selectedElement.value;
    if (!selected) {
      return;
    }
    if (selected.kind === 'component' || selected.kind === 'text') {
      replaceElement(rotatedElement(selected, selected.rotationDeg + degree));
    }
  }

  function placeSchematicInCenter(): void {
    const schematic = activeSchematic.value;
    if (!schematic || schematic.elements.length === 0) {
      return;
    }
    const bounds = getSchematicBounds(schematic);
    if (!bounds) {
      return;
    }
    const dx = schematic.settings.widthMm / 2 - (bounds.minX + bounds.maxX) / 2;
    const dy =
      schematic.settings.heightMm / 2 - (bounds.minY + bounds.maxY) / 2;
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
      return;
    }
    commitElements(elements =>
      elements.map(element => translateElement(element, dx, dy)),
    );
  }

  function alignSelectedTrace(): void {
    const selected = selectedElement.value;
    if (selected?.kind !== 'trace') {
      return;
    }
    const aligned = toggleTraceAlignment(selected);
    if (aligned !== selected) {
      replaceElement(aligned);
    }
  }

  function setSelectedRotation(rotationDeg: number): void {
    const selected = selectedElement.value;
    if (!selected) {
      return;
    }
    if (selected.kind === 'component' || selected.kind === 'text') {
      replaceElement(rotatedElement(selected, rotationDeg));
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
    clearRoutingCheck();
  }

  function undo(): void {
    const id = activeSchematicId.value;
    const previous = undoStack.value.pop();
    if (!id || !previous) {
      return;
    }
    const current = captureSnapshot();
    redoStack.value.push(current);
    schematicsStore.applyChange(id, doc => {
      doc.elements = previous.elements;
      doc.groups = previous.groups;
    });
    clearRoutingCheck();
    ensureSelection(previous.elements);
  }

  function redo(): void {
    const id = activeSchematicId.value;
    const next = redoStack.value.pop();
    if (!id || !next) {
      return;
    }
    const current = captureSnapshot();
    undoStack.value.push(current);
    schematicsStore.applyChange(id, doc => {
      doc.elements = next.elements;
      doc.groups = next.groups;
    });
    clearRoutingCheck();
    ensureSelection(next.elements);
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
    routingIssues,
    routingChecked,
    routingIssueTraceIds,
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
    addConnectedTrace,
    addConnectedPin,
    addConnectedComponent,
    removeElement,
    replaceElement,
    addGroup,
    updateGroup,
    removeGroup,
    setElementGroup,
    deleteSelected,
    rotateSelected,
    placeSchematicInCenter,
    alignSelectedTrace,
    setSelectedRotation,
    updateSettings,
    checkRouting,
    clearRoutingCheck,
    undo,
    redo,
  };
});
