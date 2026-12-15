<template>
  <svg
    class="schematic-preview"
    :viewBox="viewBox"
    preserveAspectRatio="xMidYMid meet"
    aria-hidden="true"
    focusable="false"
  >
    <rect
      class="schematic-preview__board"
      x="0"
      y="0"
      :width="schematic.settings.widthMm"
      :height="schematic.settings.heightMm"
    />
    <g v-html="artwork" />
  </svg>
</template>

<script setup lang="ts">
/**
 * @fileoverview Миниатюра схемы. Использует тот же рендерер, что редактор и G-code.
 */

import { computed } from 'vue';

import { renderSchematicArtwork } from '../../lib/render-schematic';

import type { SchematicPreviewProps } from './props';

const props = defineProps<SchematicPreviewProps>();

const artwork = computed(() => renderSchematicArtwork(props.schematic));
const viewBox = computed(() => {
  const margin =
    Math.max(
      props.schematic.settings.widthMm,
      props.schematic.settings.heightMm,
    ) *
      0.04 +
    0.5;
  return `${-margin} ${-margin} ${props.schematic.settings.widthMm + margin * 2} ${props.schematic.settings.heightMm + margin * 2}`;
});
</script>

<style scoped>
.schematic-preview {
  inline-size: 100%;
  block-size: 100%;
}

.schematic-preview__board {
  fill: var(--pcb-board);
  stroke: var(--pcb-board-border);
  stroke-width: 1px;
  vector-effect: non-scaling-stroke;
}
</style>
