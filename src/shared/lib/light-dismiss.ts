/**
 * @fileoverview Закрытие модального окна по клику на подложку там, где
 * атрибут closedby ещё не поддерживается.
 */

import { onBeforeUnmount, onMounted } from 'vue';
import type { Ref } from 'vue';

function isOutside(dialog: HTMLDialogElement, event: PointerEvent): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

export function useLightDismiss(
  dialogRef: Ref<HTMLDialogElement | null>,
  enabled: () => boolean = () => true,
): void {
  let pressedOutside = false;

  const handlePointerDown = (event: PointerEvent): void => {
    const dialog = dialogRef.value;
    if (!dialog || !enabled()) {
      return;
    }
    pressedOutside = isOutside(dialog, event);
  };

  const handlePointerUp = (event: PointerEvent): void => {
    const dialog = dialogRef.value;
    if (!dialog || !enabled()) {
      pressedOutside = false;
      return;
    }
    if (pressedOutside && isOutside(dialog, event)) {
      dialog.close();
    }
    pressedOutside = false;
  };

  onMounted(() => {
    if ('closedBy' in HTMLDialogElement.prototype) {
      return;
    }
    dialogRef.value?.addEventListener('pointerdown', handlePointerDown);
    dialogRef.value?.addEventListener('pointerup', handlePointerUp);
  });

  onBeforeUnmount(() => {
    dialogRef.value?.removeEventListener('pointerdown', handlePointerDown);
    dialogRef.value?.removeEventListener('pointerup', handlePointerUp);
  });
}
