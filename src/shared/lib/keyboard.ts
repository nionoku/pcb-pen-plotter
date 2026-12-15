/**
 * @fileoverview Вспомогательные проверки для обработчиков клавиатуры.
 */

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  const tagName = target.tagName;
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }
  return (
    target.closest('[contenteditable=""], [contenteditable="true"]') !== null
  );
}

export function isModalDialogOpen(): boolean {
  return document.querySelector('dialog[open]') !== null;
}
