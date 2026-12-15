<template>
  <li class="element-list__row">
    <span
      class="element-list__drag"
      draggable="true"
      aria-hidden="true"
      :title="t('editor.elementList.dragElement', { element: item.label })"
      @dragstart="emit('dragstart', $event)"
      @dragend="emit('dragend')"
    >
      <AppIcon
        name="drag"
        :size="16"
      />
    </span>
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
</template>

<script setup lang="ts">
/**
 * @fileoverview Строка элемента схемы с ручкой для перетаскивания.
 */

import { useI18n } from 'vue-i18n';

import { useEditorStore } from '@/features/edit-schematic/model/editor-store';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import type { IconName } from '@/shared/ui/AppIcon/icons';

interface ElementRowItem {
  id: string;
  label: string;
  icon: IconName;
  layerClass: string;
}

defineProps<{
  item: ElementRowItem;
}>();

const emit = defineEmits<{
  dragstart: [event: DragEvent];
  dragend: [];
}>();

const { t } = useI18n();
const editor = useEditorStore();
</script>

<style scoped>
.element-list__row {
  display: flex;
  align-items: center;
  gap: 0.15rem;
}

.element-list__drag {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  inline-size: 1.25rem;
  min-block-size: 2.25rem;
  color: var(--color-muted);
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.element-list__drag:active {
  cursor: grabbing;
}

.element-list__drag:hover {
  color: var(--color-accent);
}

.element-list__button {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex: 1;
  min-inline-size: 0;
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
