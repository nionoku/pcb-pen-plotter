<template>
  <AppDialog
    :open="open"
    :title="title"
    @update:open="handleOpenChange"
  >
    <p class="dialog__text">
      {{ message }}
    </p>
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
        autofocus
        :disabled="busy"
        @click="cancel"
      >
        {{ cancelLabel }}
      </button>
      <button
        type="button"
        class="button-link"
        :class="danger ? 'button-link--danger' : 'button-link--primary'"
        :disabled="busy"
        @click="confirm"
      >
        {{ confirmLabel }}
      </button>
    </div>
  </AppDialog>
</template>

<script setup lang="ts">
/**
 * @fileoverview Диалог подтверждения действия.
 */

import AppDialog from '@/shared/ui/AppDialog/AppDialog.vue';

import type { ConfirmDialogProps } from './props';

withDefaults(defineProps<ConfirmDialogProps>(), {
  confirmLabel: 'Подтвердить',
  cancelLabel: 'Отмена',
  danger: false,
  busy: false,
  error: null,
});

const emit = defineEmits<{
  'update:open': [value: boolean];
  confirm: [];
}>();

function handleOpenChange(value: boolean): void {
  emit('update:open', value);
}

function cancel(): void {
  emit('update:open', false);
}

function confirm(): void {
  emit('confirm');
}
</script>
