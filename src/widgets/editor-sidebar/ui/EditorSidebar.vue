<template>
  <aside
    class="editor-sidebar"
    aria-label="Панель редактора"
  >
    <ToolPanel />
    <ComponentPalette />
    <SchematicSettingsForm />
    <ElementInspector />
  </aside>
</template>

<script setup lang="ts">
/**
 * @fileoverview Боковая панель редактора схемы.
 */

import ComponentPalette from './ComponentPalette.vue';
import ElementInspector from './ElementInspector.vue';
import SchematicSettingsForm from './SchematicSettingsForm.vue';
import ToolPanel from './ToolPanel.vue';
</script>
