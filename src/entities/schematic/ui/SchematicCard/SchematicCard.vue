<template>
  <article class="schematic-card">
    <div class="schematic-card__preview">
      <SchematicPreview :schematic="schematic" />
    </div>
    <div class="schematic-card__body">
      <h2 class="schematic-card__title">
        <RouterLink :to="editorRoute">
          {{ schematic.name }}
        </RouterLink>
      </h2>
      <p class="schematic-card__meta">
        <span>
          {{ t('schematics.meta.modified') }}
          <time :datetime="schematic.updatedAt">{{ formattedDate }}</time>
        </span>
        <span aria-hidden="true">·</span>
        <span>{{ dimensions }}</span>
        <span aria-hidden="true">·</span>
        <span>{{ elementsLabel }}</span>
      </p>
    </div>
    <div class="schematic-card__actions">
      <button
        type="button"
        class="icon-button"
        :aria-label="t('schematics.actions.renameAria')"
        :title="t('schematics.actions.renameTitle')"
        @click="emit('rename')"
      >
        <AppIcon
          name="edit"
          :size="17"
        />
      </button>
      <button
        type="button"
        class="icon-button"
        :aria-label="t('schematics.actions.duplicateAria')"
        :title="t('schematics.actions.duplicateTitle')"
        @click="emit('duplicate')"
      >
        <AppIcon
          name="duplicate"
          :size="17"
        />
      </button>
      <button
        type="button"
        class="icon-button"
        :aria-label="t('schematics.actions.deleteAria')"
        :title="t('schematics.actions.deleteTitle')"
        @click="emit('delete')"
      >
        <AppIcon
          name="trash"
          :size="17"
        />
      </button>
    </div>
  </article>
</template>

<script setup lang="ts">
/**
 * @fileoverview Строка списка схем с миниатюрой и действиями.
 */

import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import SchematicPreview from '@/entities/schematic/ui/SchematicPreview/SchematicPreview.vue';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import { formatDateTime } from '@/shared/lib/date';
import { schematicEditorRoute } from '@/shared/lib/urls';

import type { SchematicCardProps } from './props';

const props = defineProps<SchematicCardProps>();
const { t, locale } = useI18n();

const emit = defineEmits<{
  rename: [];
  duplicate: [];
  delete: [];
}>();

const editorRoute = computed(() => schematicEditorRoute(props.schematic.id));
const numberFormatter = computed(
  () =>
    new Intl.NumberFormat(locale.value, {
      maximumFractionDigits: 2,
    }),
);
const formattedDate = computed(() =>
  formatDateTime(props.schematic.updatedAt, locale.value),
);
const dimensions = computed(() =>
  t('schematics.meta.dimensions', {
    width: numberFormatter.value.format(props.schematic.settings.widthMm),
    height: numberFormatter.value.format(props.schematic.settings.heightMm),
    unit: t('units.mm'),
  }),
);
const elementsLabel = computed(() =>
  t('schematics.meta.elements', { count: props.schematic.elements.length }),
);
</script>

<style scoped>
.schematic-card {
  display: grid;
  grid-template-columns: 8rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 1rem;
  padding-block: 1rem;
  border-block-end: 1px solid var(--color-border);
}

.schematic-card__preview {
  aspect-ratio: 3 / 2;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 0.375rem;
  background: var(--color-bg);
}

.schematic-card__body {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-inline-size: 0;
}

.schematic-card__title {
  font-size: 1.15rem;
  font-weight: 600;
}

.schematic-card__title a {
  text-decoration: none;
}

.schematic-card__title a:hover {
  color: var(--color-accent);
}

.schematic-card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  color: var(--color-muted);
  font-size: 0.8125rem;
}

.schematic-card__actions {
  display: flex;
  gap: 0.2rem;
}

@media (width <= 38rem) {
  .schematic-card {
    grid-template-columns: 5.5rem minmax(0, 1fr);
  }

  .schematic-card__actions {
    grid-column: 1 / -1;
    justify-content: flex-end;
  }
}
</style>
