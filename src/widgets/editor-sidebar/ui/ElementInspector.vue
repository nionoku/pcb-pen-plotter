<template>
  <section
    class="editor-panel"
    :aria-labelledby="titleId"
  >
    <h2 :id="titleId">Элемент</h2>
    <template v-if="selected">
      <p class="element-inspector__kind">
        {{ kindHeading }}
      </p>

      <div
        v-if="selected.kind === 'text'"
        class="field element-inspector__text"
      >
        <label
          class="field__label"
          :for="textId"
        >
          Текст
        </label>
        <input
          :id="textId"
          class="field__input"
          type="text"
          name="text"
          maxlength="200"
          autocomplete="off"
          :value="selected.text"
          @change="onTextChange"
        />
      </div>

      <div class="element-inspector__grid">
        <NumberField
          :model-value="position.x"
          label="X, мм"
          :step="0.1"
          :live="false"
          @update:model-value="moveTo($event, position.y)"
        />
        <NumberField
          :model-value="position.y"
          label="Y, мм"
          :step="0.1"
          :live="false"
          @update:model-value="moveTo(position.x, $event)"
        />
      </div>

      <div
        v-if="selected.kind === 'text'"
        class="element-inspector__grid"
      >
        <NumberField
          :model-value="selected.sizeMm"
          label="Размер, мм"
          :min="0.2"
          :max="50"
          :step="0.1"
          :live="false"
          @update:model-value="onSizeChange"
        />
        <NumberField
          :model-value="selected.rotationDeg"
          label="Поворот, °"
          :step="1"
          :live="false"
          @update:model-value="onRotationChange"
        />
      </div>

      <div
        v-else-if="selected.kind === 'component'"
        class="element-inspector__grid"
      >
        <NumberField
          :model-value="selected.rotationDeg"
          label="Поворот, °"
          :step="1"
          :live="false"
          @update:model-value="onRotationChange"
        />
      </div>

      <p
        v-if="detailsHint"
        class="hint element-inspector__hint"
      >
        {{ detailsHint }}
      </p>

      <div class="element-inspector__actions">
        <button
          v-if="isRotatable"
          type="button"
          class="button-link"
          @click="editor.rotateSelected()"
        >
          <AppIcon
            name="rotate"
            :size="16"
          />
          Повернуть на 90°
        </button>
        <button
          v-if="selected.kind === 'trace'"
          type="button"
          class="button-link"
          :aria-disabled="!canAlignTrace"
          @click="onAlignTrace"
        >
          <AppIcon
            name="align"
            :size="16"
          />
          Выровнять
        </button>
        <button
          type="button"
          class="button-link button-link--danger"
          @click="editor.deleteSelected()"
        >
          <AppIcon
            name="trash"
            :size="16"
          />
          Удалить
        </button>
      </div>
    </template>
    <p
      v-else
      class="hint"
    >
      Выберите элемент на холсте, чтобы изменить его свойства.
    </p>
  </section>
</template>

<script setup lang="ts">
/**
 * @fileoverview Свойства выделенного элемента и действия с ним.
 */

import { computed, useId } from 'vue';

import { getComponent } from '@/entities/component/model/registry';
import { hasDiagonalTraceSegments } from '@/entities/schematic/model/trace-align';
import type { SchematicElement } from '@/entities/schematic/model/types';
import { useEditorStore } from '@/features/edit-schematic/model/editor-store';
import { detachTraceAttachments } from '@/entities/schematic/model/trace-attachments';
import {
  getElementAnchor,
  translateElement,
} from '@/features/edit-schematic/model/element-geometry';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import NumberField from '@/shared/ui/NumberField/NumberField.vue';

const KIND_LABELS: Record<SchematicElement['kind'], string> = {
  trace: 'Трасса',
  pin: 'Пин',
  text: 'Надпись',
  jumper: 'Перемычка',
  component: 'Компонент',
};

const editor = useEditorStore();
const titleId = `editor-inspector-${useId()}`;
const textId = `editor-inspector-text-${useId()}`;

const selected = computed(() => editor.selectedElement);
const position = computed(() => {
  const element = selected.value;
  return element ? getElementAnchor(element) : { x: 0, y: 0 };
});
const kindHeading = computed(() => {
  const element = selected.value;
  if (!element) {
    return '';
  }
  if (element.kind === 'component') {
    const definition = getComponent(element.componentId);
    return `Компонент: ${definition?.name ?? element.componentId}`;
  }
  return KIND_LABELS[element.kind];
});
const isRotatable = computed(
  () => selected.value?.kind === 'component' || selected.value?.kind === 'text',
);
const canAlignTrace = computed(() => {
  const element = selected.value;
  return element?.kind === 'trace' && hasDiagonalTraceSegments(element.points);
});
const detailsHint = computed(() => {
  const element = selected.value;
  if (!element) {
    return '';
  }
  if (element.kind === 'trace') {
    const attached = Boolean(element.startAttachment || element.endAttachment);
    const attachmentHint = attached
      ? ' Концы, привязанные к пинам, следуют за ними; сдвиг трассы снимает привязку.'
      : '';
    const alignHint = canAlignTrace.value
      ? ' Кнопка «Выровнять» разложит диагональные участки по горизонтали и вертикали.'
      : ' Линия уже выровнена по горизонтали и вертикали.';
    return `Точек: ${element.points.length}. Ширина линии задаётся в настройках; X/Y сдвигают всю трассу. Потяните маркер внутреннего угла, чтобы задать фаску.${attachmentHint}${alignHint}`;
  }
  if (element.kind === 'pin') {
    return 'Отверстие — 50% диаметра площадки.';
  }
  if (element.kind === 'jumper') {
    return 'Ширина дуги задаётся настройкой шелкографии.';
  }
  if (element.kind === 'component') {
    return 'X/Y — левый верхний угол; первый вывод — точка привязки к сетке. Линии, привязанные к выводам, следуют за компонентом. Поворот можно менять здесь или клавишей R.';
  }
  return '';
});

function onAlignTrace(): void {
  if (!canAlignTrace.value) {
    return;
  }
  editor.alignSelectedTrace();
}

function moveTo(x: number, y: number): void {
  const element = selected.value;
  if (!element) {
    return;
  }
  const anchor = getElementAnchor(element);
  const dx = x - anchor.x;
  const dy = y - anchor.y;
  if (dx === 0 && dy === 0) {
    return;
  }
  const moved = translateElement(element, dx, dy);
  editor.replaceElement(
    moved.kind === 'trace' ? detachTraceAttachments(moved) : moved,
  );
}

function onTextChange(event: Event): void {
  const target = event.target;
  const element = selected.value;
  if (
    !(target instanceof HTMLInputElement) ||
    !element ||
    element.kind !== 'text'
  ) {
    return;
  }
  const text = target.value.trim();
  if (!text) {
    target.value = element.text;
    return;
  }
  if (text !== element.text) {
    editor.replaceElement({ ...element, text });
  }
}

function onSizeChange(value: number): void {
  const element = selected.value;
  if (element?.kind === 'text') {
    editor.replaceElement({ ...element, sizeMm: value });
  }
}

function onRotationChange(value: number): void {
  const element = selected.value;
  if (element?.kind === 'text' || element?.kind === 'component') {
    editor.setSelectedRotation(value);
  }
}
</script>

<style scoped>
.element-inspector__kind {
  margin-block-end: 0.6rem;
  font-size: 0.9375rem;
  font-weight: 600;
}

.element-inspector__text {
  margin-block-end: 0.5rem;
}

.element-inspector__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
  margin-block-end: 0.5rem;
}

.element-inspector__hint {
  margin-block-start: 0.25rem;
}

.element-inspector__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-block-start: 0.75rem;
}
</style>
