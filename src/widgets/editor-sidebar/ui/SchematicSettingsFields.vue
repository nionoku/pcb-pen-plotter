<template>
  <div class="settings-fields">
    <fieldset class="settings-fieldset">
      <legend>Плата</legend>
      <NumberField
        :model-value="settings.widthMm"
        label="Ширина платы, мм"
        :min="1"
        :max="1000"
        :step="1"
        :precision="MM_PRECISION"
        @update:model-value="update({ widthMm: $event })"
      />
      <NumberField
        :model-value="settings.heightMm"
        label="Высота платы, мм"
        :min="1"
        :max="1000"
        :step="1"
        :precision="MM_PRECISION"
        @update:model-value="update({ heightMm: $event })"
      />
      <NumberField
        :model-value="settings.gridMm"
        label="Шаг сетки, мм"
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
        <span>Привязка к сетке</span>
      </label>
    </fieldset>

    <fieldset class="settings-fieldset">
      <legend>Элементы</legend>
      <NumberField
        :model-value="settings.traceWidthMm"
        label="Ширина линий, мм"
        :min="0.05"
        :max="20"
        :step="0.05"
        :precision="MM_PRECISION"
        hint="Значение по умолчанию; у выбранной линии можно задать своё."
        @update:model-value="update({ traceWidthMm: $event })"
      />
      <NumberField
        :model-value="settings.pinDiameterMm"
        label="Ширина пинов, мм"
        :min="0.2"
        :max="20"
        :step="0.05"
        :precision="MM_PRECISION"
        hint="Внешний диаметр площадки; по умолчанию отверстие — 50%. Окантовка настраивается у выбранного пина."
        @update:model-value="update({ pinDiameterMm: $event })"
      />
      <NumberField
        :model-value="settings.silkWidthMm"
        label="Ширина шелкографии, мм"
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

import type { SchematicSettings } from '@/entities/schematic/model/types';
import { MM_PRECISION } from '@/shared/lib/geometry';
import NumberField from '@/shared/ui/NumberField/NumberField.vue';

interface SchematicSettingsFieldsProps {
  settings: SchematicSettings;
}

defineProps<SchematicSettingsFieldsProps>();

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
