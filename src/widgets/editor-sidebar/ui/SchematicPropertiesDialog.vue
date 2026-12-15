<template>
  <AppDialog
    :open="open"
    title="Название и настройки"
    :close-on-backdrop="false"
    @update:open="handleOpenChange"
  >
    <div class="schematic-properties">
      <form
        class="schematic-properties__name"
        @submit.prevent="submitName"
      >
        <label
          class="field__label"
          :for="nameId"
        >
          Название
        </label>
        <div class="schematic-properties__name-row">
          <input
            :id="nameId"
            v-model="name"
            class="field__input"
            type="text"
            name="name"
            maxlength="120"
            autocomplete="off"
            autofocus
            :aria-invalid="error ? 'true' : undefined"
            :aria-describedby="error ? errorId : undefined"
            @input="error = ''"
          />
          <button
            type="submit"
            class="button-link"
          >
            Сохранить название
          </button>
        </div>
        <p
          v-if="error"
          :id="errorId"
          class="form-error"
          role="alert"
        >
          {{ error }}
        </p>
      </form>
      <SchematicSettingsForm />
    </div>
  </AppDialog>
</template>

<script setup lang="ts">
/**
 * @fileoverview Меню названия и параметров схемы.
 */

import { ref, useId, watch } from 'vue';

import { useSchematicsStore } from '@/entities/schematic/model/store';
import AppDialog from '@/shared/ui/AppDialog/AppDialog.vue';

import SchematicSettingsForm from './SchematicSettingsForm.vue';

interface SchematicPropertiesDialogProps {
  open: boolean;
  schematicId: string;
  initialName: string;
}

const props = defineProps<SchematicPropertiesDialogProps>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const schematicsStore = useSchematicsStore();
const nameId = `schematic-name-${useId()}`;
const errorId = `schematic-name-error-${useId()}`;
const name = ref(props.initialName);
const error = ref('');

watch(
  () => [props.open, props.initialName] as const,
  ([open, initialName]) => {
    if (open) {
      name.value = initialName;
      error.value = '';
    }
  },
);

function handleOpenChange(value: boolean): void {
  emit('update:open', value);
}

function submitName(): void {
  const trimmed = name.value.trim();
  if (!trimmed) {
    error.value = 'Введите название схемы.';
    return;
  }
  schematicsStore.renameSchematic(props.schematicId, trimmed);
  name.value = trimmed;
  error.value = '';
}
</script>

<style scoped>
.schematic-properties {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.schematic-properties__name {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding-block-end: 0.9rem;
  border-block-end: 1px solid var(--color-border);
}

.schematic-properties__name-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.5rem;
  align-items: center;
}

.schematic-properties__name-row .button-link {
  white-space: nowrap;
}

.form-error {
  margin-block-start: 0.25rem;
}

@media (width <= 32rem) {
  .schematic-properties__name-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
