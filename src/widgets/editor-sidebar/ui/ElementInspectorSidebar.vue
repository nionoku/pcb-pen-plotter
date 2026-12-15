<template>
  <aside
    class="editor-sidebar"
    aria-label="Свойства и список элементов"
  >
    <ElementInspector />
    <SchematicElementList />
  </aside>
</template>

<script setup lang="ts">
/**
 * @fileoverview Правая панель редактора: свойства и список элементов.
 */

import ElementInspector from './ElementInspector.vue';
import SchematicElementList from './SchematicElementList.vue';
</script>
