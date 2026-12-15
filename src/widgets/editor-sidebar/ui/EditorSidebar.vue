<template>
  <aside
    class="editor-sidebar"
    :aria-label="t('editor.sidebars.left')"
  >
    <ToolPanel />
    <ComponentPalette />
  </aside>
</template>

<script setup lang="ts">
/**
 * @fileoverview Левая панель редактора: инструменты и библиотека компонентов.
 */

import { useI18n } from 'vue-i18n';

import ComponentPalette from './ComponentPalette.vue';
import ToolPanel from './ToolPanel.vue';

const { t } = useI18n();
</script>
