<template>
  <section
    class="editor-panel"
    :aria-labelledby="titleId"
  >
    <h2 :id="titleId">
      {{ t('editor.elementList.title') }}
      <span class="element-list__count">{{ items.length }}</span>
    </h2>

    <button
      type="button"
      class="button-link element-list__add-group"
      @click="openNewGroup"
    >
      <AppIcon
        name="plus"
        :size="16"
      />
      {{ t('editor.elementList.addGroup') }}
    </button>

    <div class="element-list__body">
      <p
        v-if="items.length === 0"
        class="hint element-list__empty"
      >
        {{ t('editor.elementList.empty') }}
      </p>

      <section
        v-for="group in groups"
        :key="group.id"
        class="element-group"
        :class="{
          'element-group--drop': isDropTarget(group.id),
        }"
        @dragover.prevent="onGroupDragOver($event, group.id)"
        @dragleave="onGroupDragLeave($event, group.id)"
        @drop.prevent="onGroupDrop($event, group.id)"
      >
        <div class="element-group__header">
          <span
            class="element-group__swatch"
            :class="{ 'element-group__swatch--none': !group.color }"
            :style="groupSwatchStyle(group)"
            aria-hidden="true"
          ></span>
          <h3 class="element-group__name">{{ group.name }}</h3>
          <button
            type="button"
            class="icon-button icon-button--plain element-group__edit"
            :aria-label="t('editor.elementList.editGroup')"
            :title="t('editor.elementList.editGroup')"
            @click="openEditGroup(group)"
          >
            <AppIcon
              name="edit"
              :size="16"
            />
          </button>
          <button
            type="button"
            class="icon-button icon-button--plain element-group__remove"
            :aria-label="t('editor.elementList.deleteGroup')"
            :title="t('editor.elementList.deleteGroup')"
            @click="editor.removeGroup(group.id)"
          >
            <AppIcon
              name="trash"
              :size="16"
            />
          </button>
        </div>

        <div class="element-group__elements">
          <p
            v-if="itemsForGroup(group.id).length === 0"
            class="hint element-group__drop-hint"
          >
            {{ t('editor.elementList.dropHere') }}
          </p>
          <ul
            v-else
            class="element-list"
          >
            <SchematicElementRow
              v-for="item in itemsForGroup(group.id)"
              :key="item.id"
              :item="item"
              @dragstart="onElementDragStart($event, item.id)"
              @dragend="onElementDragEnd"
            />
          </ul>
        </div>
      </section>

      <section
        v-if="groups.length > 0"
        class="element-group element-group--ungrouped"
        :class="{
          'element-group--drop': isDropTarget(null),
        }"
        @dragover.prevent="onGroupDragOver($event, null)"
        @dragleave="onGroupDragLeave($event, null)"
        @drop.prevent="onGroupDrop($event, null)"
      >
        <h3 class="element-group__title">
          {{ t('editor.elementList.ungrouped') }}
        </h3>
        <p
          v-if="ungroupedItems.length === 0"
          class="hint element-group__drop-hint"
        >
          {{ t('editor.elementList.dropHere') }}
        </p>
        <ul
          v-else
          class="element-list"
        >
          <SchematicElementRow
            v-for="item in ungroupedItems"
            :key="item.id"
            :item="item"
            @dragstart="onElementDragStart($event, item.id)"
            @dragend="onElementDragEnd"
          />
        </ul>
      </section>

      <ul
        v-if="groups.length === 0"
        class="element-list"
      >
        <SchematicElementRow
          v-for="item in items"
          :key="item.id"
          :item="item"
          @dragstart="onElementDragStart($event, item.id)"
          @dragend="onElementDragEnd"
        />
      </ul>
    </div>

    <SchematicGroupEditorDialog
      v-model:open="groupEditorOpen"
      :group="editingGroup"
      :suggested-name="suggestedGroupName"
    />
  </section>
</template>

<script setup lang="ts">
/**
 * @fileoverview Список всех элементов активной схемы с группами.
 */

import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';

import { getComponent } from '@/entities/component/model/registry';
import { localizedComponentName } from '@/entities/component/lib/localized-component';
import { elementColorValue } from '@/entities/schematic/model/element-colors';
import type {
  SchematicElement,
  SchematicElementKind,
  SchematicGroup,
} from '@/entities/schematic/model/types';
import { useEditorStore } from '@/features/edit-schematic/model/editor-store';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import type { IconName } from '@/shared/ui/AppIcon/icons';

import SchematicGroupEditorDialog from './SchematicGroupEditorDialog.vue';
import SchematicElementRow from './SchematicElementRow.vue';

interface ElementListItem {
  id: string;
  label: string;
  icon: IconName;
  layerClass: string;
  groupId?: string;
}

const { t } = useI18n();
const editor = useEditorStore();
const titleId = `schematic-elements-${useId()}`;
const draggingElementId = ref<string | null>(null);
const dropTarget = ref<{ groupId: string | null } | null>(null);
const groupEditorOpen = ref(false);
const editingGroupId = ref<string | null>(null);
const suggestedGroupName = ref('');

const groups = computed(() => editor.activeSchematic?.groups ?? []);
const editingGroup = computed(
  () => groups.value.find(group => group.id === editingGroupId.value) ?? null,
);

function elementIcon(kind: SchematicElementKind): IconName {
  switch (kind) {
    case 'trace':
      return 'trace';
    case 'pin':
      return 'pin';
    case 'dot':
      return 'dot';
    case 'text':
      return 'text';
    case 'jumper':
      return 'jumper';
    case 'component':
      return 'component';
  }
}

function elementLayerClass(kind: SchematicElementKind): string {
  return kind === 'text' || kind === 'jumper'
    ? 'pcb-layer-silk'
    : 'pcb-layer-layout';
}

function elementLabel(element: SchematicElement, ordinal: number): string {
  switch (element.kind) {
    case 'trace':
      return t('editor.elementList.items.trace', { n: ordinal });
    case 'pin':
      return t('editor.elementList.items.pin', { n: ordinal });
    case 'dot':
      return t('editor.elementList.items.dot', { n: ordinal });
    case 'text':
      return t('editor.elementList.items.text', {
        n: ordinal,
        text: element.text,
      });
    case 'jumper':
      return t('editor.elementList.items.jumper', { n: ordinal });
    case 'component': {
      const component = getComponent(element.componentId);
      return t('editor.elementList.items.component', {
        n: ordinal,
        name: component
          ? localizedComponentName(component)
          : element.componentId,
      });
    }
  }
}

const items = computed<ElementListItem[]>(() => {
  const counters: Partial<Record<SchematicElementKind, number>> = {};
  return (editor.activeSchematic?.elements ?? []).map(element => {
    const ordinal = (counters[element.kind] ?? 0) + 1;
    counters[element.kind] = ordinal;
    return {
      id: element.id,
      label: elementLabel(element, ordinal),
      icon: elementIcon(element.kind),
      layerClass: elementLayerClass(element.kind),
      groupId: element.groupId,
    };
  });
});

const knownGroupIds = computed(
  () => new Set(groups.value.map(group => group.id)),
);

const ungroupedItems = computed(() =>
  items.value.filter(
    item => !item.groupId || !knownGroupIds.value.has(item.groupId),
  ),
);

function itemsForGroup(groupId: string): ElementListItem[] {
  return items.value.filter(item => item.groupId === groupId);
}

function nextGroupName(): string {
  const names = new Set(groups.value.map(group => group.name));
  let ordinal = groups.value.length + 1;
  let name = t('editor.elementList.groupDefault', { n: ordinal });
  while (names.has(name)) {
    ordinal += 1;
    name = t('editor.elementList.groupDefault', { n: ordinal });
  }
  return name;
}

function openNewGroup(): void {
  editingGroupId.value = null;
  suggestedGroupName.value = nextGroupName();
  groupEditorOpen.value = true;
}

function openEditGroup(group: SchematicGroup): void {
  editingGroupId.value = group.id;
  suggestedGroupName.value = group.name;
  groupEditorOpen.value = true;
}

function groupSwatchStyle(
  group: SchematicGroup,
): Record<string, string> | undefined {
  const value = elementColorValue(group.color);
  return value ? { '--swatch-color': value } : undefined;
}

function isDropTarget(groupId: string | null): boolean {
  return dropTarget.value?.groupId === groupId;
}

function onElementDragStart(event: DragEvent, elementId: string): void {
  draggingElementId.value = elementId;
  if (!event.dataTransfer) {
    return;
  }
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', elementId);
  const row = (event.target as HTMLElement | null)?.closest('li');
  if (row) {
    event.dataTransfer.setDragImage(row, 16, 18);
  }
}

function onElementDragEnd(): void {
  draggingElementId.value = null;
  dropTarget.value = null;
}

function onGroupDragOver(event: DragEvent, groupId: string | null): void {
  if (!draggingElementId.value) {
    return;
  }
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
  dropTarget.value = { groupId };
}

function onGroupDragLeave(event: DragEvent, groupId: string | null): void {
  if (dropTarget.value?.groupId !== groupId) {
    return;
  }
  const current = event.currentTarget;
  const related = event.relatedTarget;
  if (
    current instanceof Node &&
    related instanceof Node &&
    current.contains(related)
  ) {
    return;
  }
  dropTarget.value = null;
}

function onGroupDrop(event: DragEvent, groupId: string | null): void {
  const elementId =
    event.dataTransfer?.getData('text/plain') || draggingElementId.value;
  if (elementId) {
    editor.setElementGroup(elementId, groupId);
  }
  onElementDragEnd();
}
</script>

<style scoped>
.element-list__count {
  margin-inline-start: 0.35rem;
  color: var(--color-muted);
  font-size: 0.75rem;
  font-weight: 500;
}

.element-list__add-group {
  inline-size: 100%;
  justify-content: center;
  margin-block-end: 0.5rem;
}

.element-list__empty {
  margin: 0;
}

.element-list__body {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  max-block-size: 24rem;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.element-list {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.element-group {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.45rem;
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
}

.element-group--drop {
  border-color: var(--color-accent);
  background: var(--color-accent-soft);
}

.element-group__header {
  display: flex;
  align-items: center;
  gap: 0.2rem;
}

.element-group__swatch {
  flex: none;
  inline-size: 0.75rem;
  block-size: 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 50%;
  background: var(--swatch-color);
}

.element-group__swatch--none {
  background:
    linear-gradient(
      135deg,
      transparent 44%,
      var(--color-muted) 44%,
      var(--color-muted) 56%,
      transparent 56%
    ),
    var(--color-surface);
}

.element-group__name {
  flex: 1;
  min-inline-size: 0;
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--color-text);
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: normal;
  text-transform: none;
}

.element-group__edit,
.element-group__remove {
  flex: none;
}

.element-group__remove:hover {
  color: var(--color-danger);
}

.element-group__elements {
  margin-block-start: 0.15rem;
}

.element-group__title {
  margin: 0;
  color: var(--color-muted);
  font-size: 0.75rem;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.element-group__drop-hint {
  margin: 0;
}
</style>
