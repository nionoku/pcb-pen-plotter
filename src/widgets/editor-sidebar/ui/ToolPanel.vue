<template>
  <section
    class="editor-panel"
    :aria-labelledby="titleId"
  >
    <h2 :id="titleId">Инструменты</h2>
    <div
      class="tool-panel"
      role="group"
      aria-label="Инструменты рисования"
    >
      <button
        v-for="entry in tools"
        :key="entry.id"
        type="button"
        class="tool-panel__button"
        :class="{ 'tool-panel__button--active': editor.tool === entry.id }"
        :aria-pressed="editor.tool === entry.id"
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

const editor = useEditorStore();
const titleId = `editor-tools-${useId()}`;

const tools: ToolEntry[] = [
  { id: 'select', label: 'Выбор', icon: 'select', shortcut: 'V' },
  { id: 'trace', label: 'Линия', icon: 'trace', shortcut: 'L' },
  { id: 'pin', label: 'Пин', icon: 'pin', shortcut: 'P' },
  { id: 'text', label: 'Надпись', icon: 'text', shortcut: 'T' },
  { id: 'jumper', label: 'Перемычка', icon: 'jumper', shortcut: 'J' },
];
</script>

<style scoped>
.tool-panel {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.4rem;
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

.tool-panel__button:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}

.tool-panel__button--active {
  border-color: var(--color-accent);
  background: var(--color-accent-soft);
  color: var(--color-accent);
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
