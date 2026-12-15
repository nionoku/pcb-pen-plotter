<template>
  <AppDialog
    :open="open"
    :title="title"
    :close-on-backdrop="false"
    @update:open="handleOpenChange"
  >
    <form
      class="group-editor"
      :aria-label="title"
      @submit.prevent="save"
    >
      <div class="field">
        <label
          class="field__label"
          :for="nameId"
        >
          {{ t('editor.groupDialog.name') }}
        </label>
        <input
          :id="nameId"
          ref="nameInputRef"
          v-model="name"
          class="field__input"
          type="text"
          name="group-name"
          maxlength="100"
          autocomplete="off"
          autofocus
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? errorId : undefined"
          @input="error = ''"
        />
        <p
          v-if="error"
          :id="errorId"
          class="form-error"
          role="alert"
        >
          {{ error }}
        </p>
      </div>

      <ElementColorPicker
        :model-value="color"
        :label="t('editor.groupDialog.color')"
        :empty-label="t('editor.groupDialog.noColor')"
        empty-kind="none"
        @update:model-value="color = $event"
      />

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
 * @fileoverview Модальное редактирование названия и цвета группы.
 */

import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import type { ElementColor } from '@/entities/schematic/model/element-colors';
import type { SchematicGroup } from '@/entities/schematic/model/types';
import { useEditorStore } from '@/features/edit-schematic/model/editor-store';
import AppDialog from '@/shared/ui/AppDialog/AppDialog.vue';

import ElementColorPicker from './ElementColorPicker.vue';

interface SchematicGroupEditorDialogProps {
  open: boolean;
  group: SchematicGroup | null;
  suggestedName: string;
}

const props = defineProps<SchematicGroupEditorDialogProps>();
const { t } = useI18n();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const editor = useEditorStore();
const nameId = `schematic-group-name-${useId()}`;
const errorId = `schematic-group-name-error-${useId()}`;
const name = ref('');
const color = ref<ElementColor | undefined>();
const error = ref('');
const nameInputRef = ref<HTMLInputElement | null>(null);

const title = computed(() =>
  props.group
    ? t('editor.groupDialog.titleEdit')
    : t('editor.groupDialog.titleCreate'),
);

watch(
  () => [props.open, props.group] as const,
  ([open]) => {
    if (!open) {
      return;
    }
    name.value = props.group?.name ?? props.suggestedName;
    color.value = props.group?.color;
    error.value = '';
  },
  { immediate: true },
);

function handleOpenChange(value: boolean): void {
  emit('update:open', value);
}

function close(): void {
  emit('update:open', false);
}

function save(): void {
  const trimmed = name.value.trim();
  if (!trimmed) {
    error.value = t('editor.groupDialog.nameRequired');
    nameInputRef.value?.focus();
    return;
  }
  name.value = trimmed;
  error.value = '';
  if (props.group) {
    const updated: SchematicGroup = { ...props.group, name: trimmed };
    if (color.value) {
      updated.color = color.value;
    } else {
      delete updated.color;
    }
    editor.updateGroup(updated);
  } else {
    editor.addGroup(trimmed, color.value);
  }
  emit('update:open', false);
}
</script>

<style scoped>
.group-editor {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.group-editor .dialog-actions {
  margin-block-start: 0.25rem;
}
</style>
