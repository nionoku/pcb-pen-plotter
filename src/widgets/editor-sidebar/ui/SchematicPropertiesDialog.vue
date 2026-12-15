<template>
  <AppDialog
    :open="open"
    :title="t('editor.properties.title')"
    :close-on-backdrop="false"
    @update:open="handleOpenChange"
  >
    <form
      class="schematic-properties"
      :aria-label="t('editor.properties.title')"
      @submit.prevent="apply"
    >
      <div class="field schematic-properties__name">
        <label
          class="field__label"
          :for="nameId"
        >
          {{ t('editor.properties.name') }}
        </label>
        <input
          :id="nameId"
          ref="nameInputRef"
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
        <p
          v-if="error"
          :id="errorId"
          class="form-error schematic-properties__error"
          role="alert"
        >
          {{ error }}
        </p>
      </div>
      <SchematicSettingsFields
        :settings="draftSettings"
        @update:settings="updateDraftSettings"
      />
      <p class="hint schematic-properties__hint">
        {{ t('editor.properties.hint') }}
      </p>
      <div class="dialog-actions">
        <button
          type="submit"
          class="button-link button-link--primary"
        >
          {{ t('editor.properties.apply') }}
        </button>
      </div>
    </form>
  </AppDialog>
</template>

<script setup lang="ts">
/**
 * @fileoverview Меню названия и параметров схемы.
 */

import { ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { createDefaultSchematicSettings } from '@/entities/schematic/model/defaults';
import { useSchematicsStore } from '@/entities/schematic/model/store';
import type { SchematicSettings } from '@/entities/schematic/model/types';
import { useEditorStore } from '@/features/edit-schematic/model/editor-store';
import AppDialog from '@/shared/ui/AppDialog/AppDialog.vue';

import SchematicSettingsFields from './SchematicSettingsFields.vue';

interface SchematicPropertiesDialogProps {
  open: boolean;
  schematicId: string;
  initialName: string;
}

const props = defineProps<SchematicPropertiesDialogProps>();
const { t } = useI18n();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const schematicsStore = useSchematicsStore();
const editor = useEditorStore();
const nameId = `schematic-name-${useId()}`;
const errorId = `schematic-name-error-${useId()}`;
const name = ref(props.initialName);
const error = ref('');
const nameInputRef = ref<HTMLInputElement | null>(null);
const draftSettings = ref<SchematicSettings>(createDefaultSchematicSettings());

watch(
  () => [props.open, props.schematicId] as const,
  ([open]) => {
    if (!open) {
      return;
    }
    const current = schematicsStore.getById(props.schematicId);
    name.value = current?.name ?? props.initialName;
    error.value = '';
    draftSettings.value = {
      ...(current?.settings ?? createDefaultSchematicSettings()),
    };
  },
  { immediate: true },
);

function updateDraftSettings(patch: Partial<SchematicSettings>): void {
  draftSettings.value = { ...draftSettings.value, ...patch };
}

function handleOpenChange(value: boolean): void {
  emit('update:open', value);
}

function apply(): void {
  const trimmed = name.value.trim();
  if (!trimmed) {
    error.value = t('editor.properties.nameRequired');
    nameInputRef.value?.focus();
    return;
  }
  name.value = trimmed;
  error.value = '';
  editor.updateSettings(draftSettings.value);
  schematicsStore.renameSchematic(props.schematicId, trimmed);
  emit('update:open', false);
}
</script>

<style scoped>
.schematic-properties {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.schematic-properties__name {
  padding-block-end: 0.9rem;
  border-block-end: 1px solid var(--color-border);
}

.schematic-properties__error {
  margin-block-start: 0;
}

.schematic-properties__hint {
  margin: 0;
}

.schematic-properties .dialog-actions {
  margin-block-start: 0.25rem;
}
</style>
