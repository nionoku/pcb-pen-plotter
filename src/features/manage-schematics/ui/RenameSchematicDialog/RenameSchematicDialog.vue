<template>
  <AppDialog
    :open="open"
    :title="t('schematics.renameDialog.title')"
    :close-on-backdrop="false"
    @update:open="handleOpenChange"
  >
    <form
      class="rename-dialog"
      @submit.prevent="submit"
    >
      <div class="field">
        <label
          class="field__label"
          :for="inputId"
        >
          {{ t('schematics.renameDialog.name') }}
        </label>
        <input
          :id="inputId"
          v-model="name"
          class="field__input"
          type="text"
          name="name"
          maxlength="120"
          autocomplete="off"
          autofocus
          required
        />
      </div>
      <p
        v-if="error"
        class="form-error"
        role="alert"
      >
        {{ error }}
      </p>
      <div class="dialog-actions">
        <button
          type="button"
          class="button-link"
          @click="close"
        >
          {{ t('common.cancel') }}
        </button>
        <button
          type="submit"
          class="button-link button-link--primary"
        >
          {{ t('common.save') }}
        </button>
      </div>
    </form>
  </AppDialog>
</template>

<script setup lang="ts">
/**
 * @fileoverview Диалог переименования схемы.
 */

import { ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { useSchematicsStore } from '@/entities/schematic/model/store';
import AppDialog from '@/shared/ui/AppDialog/AppDialog.vue';

import type { RenameSchematicDialogProps } from './props';

const props = defineProps<RenameSchematicDialogProps>();
const { t } = useI18n();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const schematicsStore = useSchematicsStore();
const inputId = `rename-schematic-${useId()}`;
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

function close(): void {
  emit('update:open', false);
}

function submit(): void {
  const trimmed = name.value.trim();
  if (!trimmed) {
    error.value = t('schematics.renameDialog.nameRequired');
    return;
  }
  schematicsStore.renameSchematic(props.schematicId, trimmed);
  emit('update:open', false);
}
</script>

<style scoped>
.rename-dialog {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
</style>
