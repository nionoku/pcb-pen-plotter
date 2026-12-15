<template>
  <section
    class="editor-panel"
    :aria-labelledby="titleId"
  >
    <h2 :id="titleId">Настройки</h2>
    <form
      class="settings-form"
      @submit.prevent
    >
      <fieldset class="settings-fieldset">
        <legend>Плата</legend>
        <NumberField
          :model-value="settings.widthMm"
          label="Ширина платы, мм"
          :min="1"
          :max="1000"
          :step="1"
          @update:model-value="editor.updateSettings({ widthMm: $event })"
        />
        <NumberField
          :model-value="settings.heightMm"
          label="Высота платы, мм"
          :min="1"
          :max="1000"
          :step="1"
          @update:model-value="editor.updateSettings({ heightMm: $event })"
        />
        <NumberField
          :model-value="settings.gridMm"
          label="Шаг сетки, мм"
          :min="0.1"
          :max="50"
          :step="0.01"
          @update:model-value="editor.updateSettings({ gridMm: $event })"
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
          @update:model-value="editor.updateSettings({ traceWidthMm: $event })"
        />
        <NumberField
          :model-value="settings.pinDiameterMm"
          label="Ширина пинов, мм"
          :min="0.2"
          :max="20"
          :step="0.05"
          hint="Внешний диаметр площадки; отверстие — 50%."
          @update:model-value="editor.updateSettings({ pinDiameterMm: $event })"
        />
        <NumberField
          :model-value="settings.silkWidthMm"
          label="Ширина шелкографии, мм"
          :min="0.05"
          :max="5"
          :step="0.05"
          @update:model-value="editor.updateSettings({ silkWidthMm: $event })"
        />
        <NumberField
          :model-value="settings.chamferMm"
          label="Фаска углов, мм"
          :min="0"
          :max="100"
          :step="0.1"
          hint="0 — без фаски. Срезает внутренние углы трасс; у прямых углов срез идёт под 45°. Индивидуальная фаска угла задаётся перетаскиванием его маркера у выбранной линии."
          @update:model-value="editor.updateSettings({ chamferMm: $event })"
        />
        <NumberField
          :model-value="settings.textSizeMm"
          label="Размер новых надписей, мм"
          :min="0.2"
          :max="50"
          :step="0.1"
          @update:model-value="editor.updateSettings({ textSizeMm: $event })"
        />
      </fieldset>
    </form>
    <p class="hint settings-form__hint">
      Изменения применяются сразу и сохраняются в OPFS.
    </p>
  </section>
</template>

<script setup lang="ts">
/**
 * @fileoverview Параметры платы и элементов.
 */

import { computed, useId } from 'vue';

import { createDefaultSchematicSettings } from '@/entities/schematic/model/defaults';
import { useEditorStore } from '@/features/edit-schematic/model/editor-store';
import NumberField from '@/shared/ui/NumberField/NumberField.vue';

const editor = useEditorStore();
const titleId = `editor-settings-${useId()}`;
const snapId = `editor-snap-${useId()}`;

const settings = computed(
  () => editor.activeSchematic?.settings ?? createDefaultSchematicSettings(),
);

function onSnapChange(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLInputElement) {
    editor.updateSettings({ snapToGrid: target.checked });
  }
}
</script>

<style scoped>
.settings-form {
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

.settings-form__hint {
  margin-block-start: 0.75rem;
}
</style>
