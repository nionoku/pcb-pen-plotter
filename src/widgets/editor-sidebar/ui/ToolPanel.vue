<template>
  <section
    class="editor-panel"
    :aria-labelledby="titleId"
  >
    <h2 :id="titleId">{{ t('editor.tools.title') }}</h2>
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
        {{ t(section.labelKey) }}
      </h3>
      <div class="tool-panel">
        <button
          v-for="entry in section.tools"
          :key="entry.id"
          type="button"
          class="tool-panel__button"
          :aria-pressed="editor.tool === entry.id"
          :aria-keyshortcuts="entry.shortcut"
          :title="`${t(entry.labelKey)} (${entry.shortcut})`"
          @click="editor.setTool(entry.id)"
        >
          <AppIcon
            :name="entry.icon"
            :size="18"
          />
          <span class="tool-panel__label">{{ t(entry.labelKey) }}</span>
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
import { useI18n } from 'vue-i18n';

import { useEditorStore } from '@/features/edit-schematic/model/editor-store';
import type { EditorTool } from '@/features/edit-schematic/model/editor-store';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import type { IconName } from '@/shared/ui/AppIcon/icons';

interface ToolEntry {
  id: EditorTool;
  labelKey: string;
  icon: IconName;
  shortcut: string;
}

interface ToolSection {
  id: string;
  labelKey: string;
  showHeading: boolean;
  tools: ToolEntry[];
}

const { t } = useI18n();
const editor = useEditorStore();
const sectionId = useId();
const titleId = `editor-tools-${sectionId}`;
const groupId = `editor-tool-group-${sectionId}`;

const sections: ToolSection[] = [
  {
    id: 'selection',
    labelKey: 'editor.tools.sections.selection',
    showHeading: false,
    tools: [
      {
        id: 'select',
        labelKey: 'editor.tools.entries.select',
        icon: 'select',
        shortcut: 'V',
      },
    ],
  },
  {
    id: 'layout',
    labelKey: 'editor.tools.sections.layout',
    showHeading: true,
    tools: [
      {
        id: 'trace',
        labelKey: 'editor.tools.entries.trace',
        icon: 'trace',
        shortcut: 'L',
      },
      {
        id: 'pin',
        labelKey: 'editor.tools.entries.pin',
        icon: 'pin',
        shortcut: 'P',
      },
      {
        id: 'dot',
        labelKey: 'editor.tools.entries.dot',
        icon: 'dot',
        shortcut: 'D',
      },
    ],
  },
  {
    id: 'silk',
    labelKey: 'editor.tools.sections.silkscreen',
    showHeading: true,
    tools: [
      {
        id: 'text',
        labelKey: 'editor.tools.entries.text',
        icon: 'text',
        shortcut: 'T',
      },
      {
        id: 'jumper',
        labelKey: 'editor.tools.entries.jumper',
        icon: 'jumper',
        shortcut: 'J',
      },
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
