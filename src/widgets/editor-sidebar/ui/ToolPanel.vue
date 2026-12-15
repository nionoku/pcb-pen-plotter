<template>
  <section
    class="editor-panel"
    :aria-labelledby="titleId"
  >
    <h2 :id="titleId">Инструменты</h2>
    <div
      v-for="section in sections"
      :key="section.id"
      class="tool-panel__section"
      :role="section.showHeading ? 'group' : undefined"
      :aria-labelledby="
        section.showHeading ? `${groupId}-${section.id}` : undefined
      "
    >
      <h3
        v-if="section.showHeading"
        :id="`${groupId}-${section.id}`"
      >
        {{ section.label }}
      </h3>
      <div class="tool-panel">
        <button
          v-for="entry in section.tools"
          :key="entry.id"
          type="button"
          class="tool-panel__button"
          :aria-pressed="editor.tool === entry.id"
          :aria-keyshortcuts="entry.shortcut"
          :title="`${entry.label} (${entry.shortcut})`"
          @click="editor.setTool(entry.id)"
        >
          <AppIcon
            :name="entry.icon"
            :size="18"
          />
          <span class="tool-panel__label">{{ entry.label }}</span>
          <kbd class="tool-panel__shortcut">{{ entry.shortcut }}</kbd>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
/**
 * @fileoverview Панель выбора инструментов редактора.
 */

import { useId } from 'vue';

import { useEditorStore } from '@/features/edit-schematic/model/editor-store';
import type { EditorTool } from '@/features/edit-schematic/model/editor-store';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import type { IconName } from '@/shared/ui/AppIcon/icons';

interface ToolEntry {
  id: EditorTool;
  label: string;
  icon: IconName;
  shortcut: string;
}

interface ToolSection {
  id: string;
  label: string;
  showHeading: boolean;
  tools: ToolEntry[];
}

const editor = useEditorStore();
const sectionId = useId();
const titleId = `editor-tools-${sectionId}`;
const groupId = `editor-tool-group-${sectionId}`;

const sections: ToolSection[] = [
  {
    id: 'selection',
    label: 'Выбор',
    showHeading: false,
    tools: [{ id: 'select', label: 'Выбор', icon: 'select', shortcut: 'V' }],
  },
  {
    id: 'layout',
    label: 'Макет',
    showHeading: true,
    tools: [
      { id: 'trace', label: 'Линия', icon: 'trace', shortcut: 'L' },
      { id: 'pin', label: 'Пин', icon: 'pin', shortcut: 'P' },
      { id: 'dot', label: 'Точка', icon: 'dot', shortcut: 'D' },
    ],
  },
  {
    id: 'silk',
    label: 'Шелкография',
    showHeading: true,
    tools: [
      { id: 'text', label: 'Надпись', icon: 'text', shortcut: 'T' },
      { id: 'jumper', label: 'Перемычка', icon: 'jumper', shortcut: 'J' },
    ],
  },
];
</script>

<style scoped>
.tool-panel {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.4rem;
}

.tool-panel__section + .tool-panel__section {
  margin-block-start: 0.75rem;
}

.tool-panel__section > h3 {
  margin-block-end: 0.4rem;
}

.tool-panel__button {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-block-size: 2.5rem;
  padding: 0.35rem 0.5rem;
  border: 1px solid var(--color-border);
  border-radius: 0.375rem;
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 0.8125rem;
  text-align: start;
}

.tool-panel__button[aria-pressed='true'] {
  border-color: var(--color-accent);
  background: var(--color-accent-soft);
  color: var(--color-accent);
}

@media (hover: hover) {
  .tool-panel__button:hover {
    border-color: var(--color-accent);
    color: var(--color-accent);
  }
}

.tool-panel__label {
  flex: 1;
  min-inline-size: 0;
}

.tool-panel__shortcut {
  padding: 0.05rem 0.3rem;
  border: 1px solid var(--color-border);
  border-radius: 0.2rem;
  color: var(--color-muted);
  font-size: 0.6875rem;
  line-height: 1.4;
}
</style>
