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
        {{ cancelText }}
      </button>
      <button
        type="button"
        class="button-link"
        :class="danger ? 'button-link--danger' : 'button-link--primary'"
        :disabled="busy"
        @click="confirm"
      >
        {{ confirmText }}
      </button>
    </div>
  </AppDialog>
</template>

<script setup lang="ts">
/**
 * @fileoverview Диалог подтверждения действия.
 */

import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import AppDialog from '@/shared/ui/AppDialog/AppDialog.vue';

import type { ConfirmDialogProps } from './props';

const props = withDefaults(defineProps<ConfirmDialogProps>(), {
  danger: false,
  busy: false,
  error: null,
});
const { t } = useI18n();
const cancelText = computed(() => props.cancelLabel ?? t('common.cancel'));
const confirmText = computed(() => props.confirmLabel ?? t('common.confirm'));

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
