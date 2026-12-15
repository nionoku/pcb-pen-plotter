<template>
  <svg
    class="component-preview"
    :viewBox="viewBox"
    preserveAspectRatio="xMidYMid meet"
    aria-hidden="true"
    focusable="false"
  >
    <g v-html="component.svg" />
  </svg>
</template>

<script setup lang="ts">
/**
 * @fileoverview Миниатюра библиотечного компонента.
 */

import { computed } from 'vue';

import type { ComponentPreviewProps } from './props';

const props = defineProps<ComponentPreviewProps>();

const viewBox = computed(() => {
  const { widthMm, heightMm } = props.component.sizeMm;
  const margin = 0.6;
  return `${-margin} ${-margin} ${widthMm + margin * 2} ${heightMm + margin * 2}`;
});
</script>

<style scoped>
.component-preview {
  inline-size: 100%;
  block-size: 100%;
}
</style>
