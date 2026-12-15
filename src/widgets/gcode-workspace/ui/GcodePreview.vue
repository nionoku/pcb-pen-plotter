<template>
  <figure class="gcode-preview">
    <figcaption
      :id="captionId"
      class="gcode-preview__caption"
    >
      {{ t('gcode.previewCaption') }}
    </figcaption>
    <div class="gcode-preview__frame">
      <svg
        class="gcode-preview__svg"
        :viewBox="viewBox"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        :aria-labelledby="captionId"
      >
        <rect
          class="gcode-preview__board"
          x="0"
          y="0"
          :width="schematic.settings.widthMm"
          :height="schematic.settings.heightMm"
        />
        <g
          class="gcode-preview__artwork"
          v-html="artwork"
        />
      </svg>
    </div>
  </figure>
</template>

<script setup lang="ts">
/**
 * @fileoverview Предпросмотр рисунка, который попадёт в G-code.
 */

import { computed, useId } from 'vue';
import { useI18n } from 'vue-i18n';

import { renderSchematicArtwork } from '@/entities/schematic/lib/render-schematic';
import type {
  Schematic,
  SchematicElement,
} from '@/entities/schematic/model/types';
import { getElementsBounds } from '@/features/edit-schematic/model/element-geometry';
import type { SchematicLayerVisibility } from '@/shared/lib/layers';

interface GcodePreviewProps {
  schematic: Schematic;
  layers: SchematicLayerVisibility;
}

const props = defineProps<GcodePreviewProps>();
const { t } = useI18n();
const captionId = `gcode-preview-${useId()}`;

const artwork = computed(() =>
  renderSchematicArtwork(props.schematic, props.layers),
);

function isElementVisible(
  element: SchematicElement,
  layers: SchematicLayerVisibility,
): boolean {
  if (
    element.kind === 'trace' ||
    element.kind === 'pin' ||
    element.kind === 'dot'
  ) {
    return layers.layout;
  }
  if (element.kind === 'text' || element.kind === 'jumper') {
    return layers.silkscreen;
  }
  return layers.layout || layers.silkscreen;
}

const contentBounds = computed(() => {
  const current = props.schematic;
  return getElementsBounds(
    current.elements.filter(element => isElementVisible(element, props.layers)),
    current,
  );
});

const viewBox = computed(() => {
  const current = props.schematic;
  const bounds = contentBounds.value;
  if (bounds) {
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxY - bounds.minY;
    const margin = Math.max(width, height) * 0.04 + 0.5;
    return `${bounds.minX - margin} ${bounds.minY - margin} ${width + margin * 2} ${height + margin * 2}`;
  }
  const { widthMm, heightMm } = current.settings;
  const margin = Math.max(widthMm, heightMm) * 0.04 + 0.5;
  return `${-margin} ${-margin} ${widthMm + margin * 2} ${heightMm + margin * 2}`;
});
</script>

<style scoped>
.gcode-preview {
  margin: 0 0 0.75rem;
}

.gcode-preview__caption {
  margin-block-end: 0.35rem;
  color: var(--color-muted);
  font-size: 0.8125rem;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.gcode-preview__frame {
  padding: 0.25rem;
  border: 1px solid var(--color-border);
  border-radius: 0.375rem;
  background: var(--color-bg);
}

.gcode-preview__svg {
  display: block;
  inline-size: 100%;
  block-size: clamp(11rem, 32dvh, 20rem);
}

.gcode-preview__artwork {
  color: var(--color-text);
}

.gcode-preview__artwork :deep(.pcb-layer-layout),
.gcode-preview__artwork :deep(.pcb-layer-silk) {
  color: var(--color-text);
}

/* G-code draws with a single pen: ignore per-element and per-layer colors. */
.gcode-preview__artwork :deep([stroke]:not([stroke='none'])) {
  stroke: var(--color-text);
}

.gcode-preview__artwork :deep([fill]:not([fill='none'])) {
  fill: var(--color-text);
}

.gcode-preview__board {
  fill: var(--pcb-board);
  stroke: var(--pcb-board-border);
  stroke-width: 1px;
  vector-effect: non-scaling-stroke;
}
</style>
