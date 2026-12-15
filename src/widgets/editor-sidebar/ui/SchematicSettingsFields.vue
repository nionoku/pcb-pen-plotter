<template>
  <div class="settings-fields">
    <fieldset class="settings-fieldset">
      <legend>{{ t('editor.settings.board') }}</legend>
      <NumberField
        :model-value="settings.widthMm"
        :label="t('editor.settings.width')"
        :min="1"
        :max="1000"
        :step="1"
        :precision="MM_PRECISION"
        @update:model-value="update({ widthMm: $event })"
      />
      <NumberField
        :model-value="settings.heightMm"
        :label="t('editor.settings.height')"
        :min="1"
        :max="1000"
        :step="1"
        :precision="MM_PRECISION"
        @update:model-value="update({ heightMm: $event })"
      />
      <NumberField
        :model-value="settings.gridMm"
        :label="t('editor.settings.grid')"
        :min="0.1"
        :max="50"
        :step="0.01"
        :precision="MM_PRECISION"
        @update:model-value="update({ gridMm: $event })"
      />
      <label
        class="checkbox"
        :for="snapId"
      >
        <input
          :id="snapId"
          type="checkbox"
          :checked="settings.snapToGrid"
          @change="onSnapChange"
        />
        <span>{{ t('editor.settings.snap') }}</span>
      </label>
    </fieldset>

    <fieldset class="settings-fieldset">
      <legend>{{ t('editor.settings.elements') }}</legend>
      <NumberField
        :model-value="settings.traceWidthMm"
        :label="t('editor.settings.traceWidth')"
        :min="0.05"
        :max="20"
        :step="0.05"
        :precision="MM_PRECISION"
        :hint="t('editor.settings.traceWidthHint')"
        @update:model-value="update({ traceWidthMm: $event })"
      />
      <NumberField
        :model-value="settings.pinDiameterMm"
        :label="t('editor.settings.pinWidth')"
        :min="0.2"
        :max="20"
        :step="0.05"
        :precision="MM_PRECISION"
        :hint="t('editor.settings.pinWidthHint')"
        @update:model-value="update({ pinDiameterMm: $event })"
      />
      <NumberField
        :model-value="settings.silkWidthMm"
        :label="t('editor.settings.silkWidth')"
        :min="0.05"
        :max="5"
        :step="0.05"
        :precision="MM_PRECISION"
        @update:model-value="update({ silkWidthMm: $event })"
      />
    </fieldset>
  </div>
</template>

<script setup lang="ts">
/**
 * @fileoverview Поля параметров платы и элементов.
 */

import { useId } from 'vue';
import { useI18n } from 'vue-i18n';

import type { SchematicSettings } from '@/entities/schematic/model/types';
import { MM_PRECISION } from '@/shared/lib/geometry';
import NumberField from '@/shared/ui/NumberField/NumberField.vue';

interface SchematicSettingsFieldsProps {
  settings: SchematicSettings;
}

defineProps<SchematicSettingsFieldsProps>();

const { t } = useI18n();

const emit = defineEmits<{
  'update:settings': [patch: Partial<SchematicSettings>];
}>();

const snapId = `editor-snap-${useId()}`;

function update(patch: Partial<SchematicSettings>): void {
  emit('update:settings', patch);
}

function onSnapChange(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLInputElement) {
    update({ snapToGrid: target.checked });
  }
}
</script>

<style scoped>
.settings-fields {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.settings-fieldset {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.settings-fieldset legend {
  margin-block-end: 0.4rem;
  padding: 0;
  color: var(--color-muted);
  font-size: 0.75rem;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
</style>
