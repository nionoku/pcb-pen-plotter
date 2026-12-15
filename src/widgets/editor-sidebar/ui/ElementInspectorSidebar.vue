<template>
  <aside
    class="editor-sidebar"
    :aria-label="t('editor.sidebars.right')"
  >
    <ElementInspector />
    <SchematicElementList />
    <div class="editor-sidebar__routing">
      <button
        type="button"
        class="button-link editor-sidebar__routing-button"
        @click="editor.checkRouting()"
      >
        <AppIcon
          name="check"
          :size="17"
        />
        {{ t('editor.checkRouting') }}
      </button>
      <span
        v-if="routingMessage"
        class="editor-sidebar__routing-status"
        :class="{
          'editor-sidebar__routing-status--error':
            editor.routingIssues.length > 0,
        }"
        role="status"
        aria-live="polite"
      >
        {{ routingMessage }}
      </span>
    </div>
  </aside>
</template>

<script setup lang="ts">
/**
 * @fileoverview Правая панель редактора: свойства и список элементов.
 */

import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import { useEditorStore } from '@/features/edit-schematic/model/editor-store';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';

import ElementInspector from './ElementInspector.vue';
import SchematicElementList from './SchematicElementList.vue';

const { t } = useI18n();
const editor = useEditorStore();

const routingMessage = computed(() => {
  if (!editor.routingChecked) {
    return '';
  }
  return editor.routingIssues.length > 0
    ? t('editor.routingIssues', { count: editor.routingIssues.length })
    : t('editor.routingOk');
});
</script>

<style scoped>
.editor-sidebar__routing {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.editor-sidebar__routing-button {
  inline-size: 100%;
  justify-content: center;
}

.editor-sidebar__routing-status {
  color: var(--color-success);
  font-size: 0.8125rem;
}

.editor-sidebar__routing-status--error {
  color: var(--color-orange);
}
</style>
