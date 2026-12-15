<template>
  <section
    class="editor-panel"
    :aria-labelledby="titleId"
  >
    <h2 :id="titleId">Компоненты</h2>
    <p class="hint component-palette__intro">
      Кликните компонент и укажите место на холсте или перетащите его. Первый
      вывод встанет в указанную точку и привяжется к сетке.
    </p>
    <div
      v-for="group in groups"
      :key="group.category"
      class="component-palette__group"
    >
      <h3>{{ group.label }}</h3>
      <div class="component-palette">
        <button
          v-for="component in group.items"
          :key="component.id"
          type="button"
          class="component-palette__button"
          :class="{
            'component-palette__button--active':
              editor.tool === 'component' &&
              editor.armedComponentId === component.id,
          }"
          :aria-pressed="
            editor.tool === 'component' &&
            editor.armedComponentId === component.id
          "
          :title="`${component.description} Кликните, затем укажите место на холсте, или перетащите. Первый вывод встанет в указанную точку.`"
          draggable="true"
          @click="editor.armComponent(component.id)"
          @dragstart="handleDragStart($event, component.id)"
        >
          <span class="component-palette__preview">
            <ComponentPreview :component="component" />
          </span>
          <span class="component-palette__name">{{ component.name }}</span>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
/**
 * @fileoverview Библиотека компонентов в боковой панели.
 */

import { useId } from 'vue';

import { listComponents } from '@/entities/component/model/registry';
import { COMPONENT_CATEGORY_LABELS } from '@/entities/component/model/types';
import type {
  ComponentCategory,
  ComponentDefinition,
} from '@/entities/component/model/types';
import ComponentPreview from '@/entities/component/ui/ComponentPreview/ComponentPreview.vue';
import { useEditorStore } from '@/features/edit-schematic/model/editor-store';

const editor = useEditorStore();
const titleId = `editor-components-${useId()}`;

const CATEGORY_ORDER: ComponentCategory[] = [
  'passive',
  'ic',
  'module',
  'connector',
  'other',
];

interface ComponentGroup {
  category: ComponentCategory;
  label: string;
  items: ComponentDefinition[];
}

const groups: ComponentGroup[] = CATEGORY_ORDER.map(category => ({
  category,
  label: COMPONENT_CATEGORY_LABELS[category],
  items: listComponents().filter(component => component.category === category),
})).filter(group => group.items.length > 0);

function handleDragStart(event: DragEvent, componentId: string): void {
  if (!event.dataTransfer) {
    return;
  }
  event.dataTransfer.setData('application/x-pcb-component', componentId);
  event.dataTransfer.setData('text/plain', componentId);
  event.dataTransfer.effectAllowed = 'copy';
}
</script>

<style scoped>
.component-palette__intro {
  margin-block-end: 0.6rem;
}

.component-palette__group + .component-palette__group {
  margin-block-start: 0.75rem;
}

.component-palette {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.4rem;
  margin-block-start: 0.4rem;
}

.component-palette__button {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.35rem;
  border: 1px solid var(--color-border);
  border-radius: 0.375rem;
  background: var(--color-surface);
  color: var(--color-text);
  cursor: grab;
  text-align: start;
}

.component-palette__button:hover {
  border-color: var(--color-accent);
}

.component-palette__button--active {
  border-color: var(--color-accent);
  background: var(--color-accent-soft);
}

.component-palette__preview {
  display: block;
  block-size: 3.5rem;
  padding: 0.25rem;
  border: 1px solid var(--color-border);
  border-radius: 0.25rem;
  background: var(--pcb-board);
}

.component-palette__name {
  font-size: 0.75rem;
  line-height: 1.25;
}
</style>
