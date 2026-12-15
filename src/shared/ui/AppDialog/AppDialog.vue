<template>
  <Teleport to="body">
    <dialog
      ref="dialogRef"
      class="dialog app-dialog"
      :closedby="closeOnBackdrop ? 'any' : 'closerequest'"
      :aria-labelledby="titleId"
      @close="handleClose"
    >
      <div class="app-dialog__header">
        <h1
          :id="titleId"
          class="dialog__title"
        >
          {{ title }}
        </h1>
        <button
          type="button"
          class="icon-button icon-button--plain"
          :aria-label="t('common.close')"
          @click="closeDialog"
        >
          <AppIcon
            name="close"
            :size="18"
          />
        </button>
      </div>
      <slot />
    </dialog>
  </Teleport>
</template>

<script setup lang="ts">
/**
 * @fileoverview Обёртка над нативным модальным диалогом.
 */

import { nextTick, onMounted, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { useLightDismiss } from '@/shared/lib/light-dismiss';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';

import type { AppDialogProps } from './props';

const { t } = useI18n();
const props = withDefaults(defineProps<AppDialogProps>(), {
  closeOnBackdrop: true,
});

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const dialogRef = ref<HTMLDialogElement | null>(null);
const titleId = useId();

useLightDismiss(dialogRef, () => props.closeOnBackdrop);

function closeDialog(): void {
  dialogRef.value?.close();
}

function handleClose(): void {
  if (dialogRef.value) {
    dialogRef.value.returnValue = '';
  }
  emit('update:open', false);
}

function syncOpenState(value: boolean): void {
  const dialog = dialogRef.value;
  if (!dialog) {
    return;
  }
  if (value && !dialog.open) {
    dialog.showModal();
  } else if (!value && dialog.open) {
    dialog.close();
  }
}

onMounted(() => {
  if (props.open) {
    void nextTick(() => syncOpenState(true));
  }
});

watch(
  () => props.open,
  value => {
    void nextTick(() => syncOpenState(value));
  },
);
</script>

<style scoped>
.app-dialog__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-block-end: 0.75rem;
}

.app-dialog__header .dialog__title {
  margin: 0;
}
</style>
