<template>
  <aside
    class="editor-sidebar"
    aria-label="Инструменты и компоненты"
  >
    <ToolPanel />
    <ComponentPalette />
  </aside>
</template>

<script setup lang="ts">
/**
 * @fileoverview Левая панель редактора: инструменты и библиотека компонентов.
 */

import ComponentPalette from './ComponentPalette.vue';
import ToolPanel from './ToolPanel.vue';
</script>
