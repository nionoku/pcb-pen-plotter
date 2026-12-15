<template>
  <aside
    class="editor-sidebar"
    :aria-label="t('editor.sidebars.right')"
  >
    <ElementInspector />
    <SchematicElementList />
  </aside>
</template>

<script setup lang="ts">
/**
 * @fileoverview Правая панель редактора: свойства и список элементов.
 */

import { useI18n } from 'vue-i18n';

import ElementInspector from './ElementInspector.vue';
import SchematicElementList from './SchematicElementList.vue';

const { t } = useI18n();
</script>
