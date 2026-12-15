<template>
  <section
    class="editor-panel"
    :aria-labelledby="titleId"
  >
    <h2 :id="titleId">
      {{ t('editor.elementList.title') }}
      <span class="element-list__count">{{ items.length }}</span>
    </h2>
    <p
      v-if="items.length === 0"
      class="hint element-list__empty"
    >
      {{ t('editor.elementList.empty') }}
    </p>
    <ul
      v-else
      class="element-list"
    >
      <li
        v-for="item in items"
        :key="item.id"
      >
        <button
          type="button"
          class="element-list__button"
          :aria-current="item.id === editor.selectedId ? 'true' : undefined"
          :title="item.label"
          @click="editor.select(item.id)"
        >
          <span
            class="element-list__icon"
            :class="item.layerClass"
          >
            <AppIcon
              :name="item.icon"
              :size="16"
            />
          </span>
          <span class="element-list__label">{{ item.label }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
/**
 * @fileoverview Список всех элементов активной схемы с выбором по клику.
 */

import { computed, useId } from 'vue';
import { useI18n } from 'vue-i18n';

import { getComponent } from '@/entities/component/model/registry';
import { localizedComponentName } from '@/entities/component/lib/localized-component';
import type {
  SchematicElement,
  SchematicElementKind,
} from '@/entities/schematic/model/types';
import { useEditorStore } from '@/features/edit-schematic/model/editor-store';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import type { IconName } from '@/shared/ui/AppIcon/icons';

interface ElementListItem {
  id: string;
  label: string;
  icon: IconName;
  layerClass: string;
}

const { t } = useI18n();
const editor = useEditorStore();
const titleId = `schematic-elements-${useId()}`;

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
    };
  });
});
</script>

<style scoped>
.element-list__count {
  margin-inline-start: 0.35rem;
  color: var(--color-muted);
  font-size: 0.75rem;
  font-weight: 500;
}

.element-list__empty {
  margin: 0;
}

.element-list {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  max-block-size: 22rem;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  list-style: none;
}

.element-list__button {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  inline-size: 100%;
  min-block-size: 2.25rem;
  padding: 0.3rem 0.45rem;
  border: 1px solid transparent;
  border-radius: 0.375rem;
  background: transparent;
  color: var(--color-text);
  font: inherit;
  font-size: 0.8125rem;
  text-align: start;
  cursor: pointer;
}

.element-list__button[aria-current='true'] {
  border-color: var(--color-accent);
  background: var(--color-accent-soft);
  color: var(--color-accent);
}

@media (hover: hover) {
  .element-list__button:hover {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }
}

.element-list__icon {
  display: inline-flex;
  flex: none;
}

.element-list__label {
  flex: 1;
  min-inline-size: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
