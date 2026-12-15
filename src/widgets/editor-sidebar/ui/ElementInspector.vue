<template>
  <section
    class="editor-panel"
    :aria-labelledby="titleId"
  >
    <h2 :id="titleId">{{ t('editor.inspector.title') }}</h2>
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
          {{ t('editor.inspector.text') }}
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
          :label="t('editor.inspector.x')"
          :step="0.1"
          :precision="MM_PRECISION"
          :live="false"
          @update:model-value="moveTo($event, position.y)"
        />
        <NumberField
          :model-value="position.y"
          :label="t('editor.inspector.y')"
          :step="0.1"
          :precision="MM_PRECISION"
          :live="false"
          @update:model-value="moveTo(position.x, $event)"
        />
      </div>

      <div
        v-if="selected.kind === 'trace' || selected.kind === 'pin'"
        class="element-inspector__width"
      >
        <NumberField
          :model-value="widthValue"
          :label="widthLabel"
          :min="0.05"
          :max="widthMax"
          :step="0.05"
          :precision="MM_PRECISION"
          :hint="widthHint"
          :live="false"
          @update:model-value="onWidthChange"
        />
      </div>

      <div
        v-if="selected.kind === 'text'"
        class="element-inspector__grid"
      >
        <NumberField
          :model-value="selected.sizeMm"
          :label="t('editor.inspector.size')"
          :min="0.2"
          :max="50"
          :step="0.1"
          :precision="MM_PRECISION"
          :live="false"
          @update:model-value="onSizeChange"
        />
        <NumberField
          :model-value="selected.rotationDeg"
          :label="t('editor.inspector.rotation')"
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
          :label="t('editor.inspector.rotation')"
          :step="1"
          :live="false"
          @update:model-value="onRotationChange"
        />
      </div>

      <ElementColorPicker
        v-if="isColorable"
        :model-value="colorValue"
        :empty-label="colorEmptyLabel"
        :empty-kind="colorEmptyKind"
        :empty-color="colorEmptyColor"
        @update:model-value="onColorChange"
      />

      <div
        v-if="groups.length > 0"
        class="field element-inspector__group"
      >
        <label
          class="field__label"
          :for="groupSelectId"
        >
          {{ t('editor.inspector.group') }}
        </label>
        <select
          :id="groupSelectId"
          class="field__input"
          :value="selectedGroupId"
          @change="onGroupChange"
        >
          <option value="">{{ t('editor.inspector.noGroup') }}</option>
          <option
            v-for="group in groups"
            :key="group.id"
            :value="group.id"
          >
            {{ group.name }}
          </option>
        </select>
      </div>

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
          {{ t('editor.inspector.rotate45') }}
        </button>
        <button
          v-if="selected.kind === 'trace'"
          type="button"
          class="button-link"
          :aria-disabled="!canAlignTrace"
          :title="alignTitle"
          @click="onAlignTrace"
        >
          <AppIcon
            name="align"
            :size="16"
          />
          {{ t('editor.inspector.align') }}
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
          {{ t('editor.inspector.delete') }}
        </button>
      </div>
    </template>
    <p
      v-else
      class="hint"
    >
      {{ t('editor.inspector.empty') }}
    </p>
  </section>
</template>

<script setup lang="ts">
/**
 * @fileoverview Свойства выделенного элемента и действия с ним.
 */

import { computed, useId } from 'vue';
import { useI18n } from 'vue-i18n';

import { getComponent } from '@/entities/component/model/registry';
import { elementColorValue } from '@/entities/schematic/model/element-colors';
import type { ElementColor } from '@/entities/schematic/model/element-colors';
import { localizedComponentName } from '@/entities/component/lib/localized-component';
import {
  getDefaultPinOutlineWidthMm,
  getPinPadGeometry,
  getTraceWidthMm,
} from '@/entities/schematic/model/element-dimensions';
import {
  canToggleTraceAlignment,
  getAlignmentAction,
} from '@/entities/schematic/model/trace-align';
import { useEditorStore } from '@/features/edit-schematic/model/editor-store';
import { detachTraceAttachments } from '@/entities/schematic/model/trace-attachments';
import { MM_PRECISION } from '@/shared/lib/geometry';
import {
  getElementAnchor,
  translateElement,
} from '@/features/edit-schematic/model/element-geometry';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import ElementColorPicker from './ElementColorPicker.vue';
import NumberField from '@/shared/ui/NumberField/NumberField.vue';

const { t } = useI18n();
const editor = useEditorStore();
const titleId = `editor-inspector-${useId()}`;
const textId = `editor-inspector-text-${useId()}`;
const groupSelectId = `editor-inspector-group-${useId()}`;

const selected = computed(() => editor.selectedElement);
const settings = computed(() => editor.activeSchematic?.settings ?? null);
const groups = computed(() => editor.activeSchematic?.groups ?? []);
const selectedGroup = computed(() => {
  const groupId = selected.value?.groupId;
  return groupId
    ? (groups.value.find(group => group.id === groupId) ?? null)
    : null;
});
const selectedGroupId = computed(() => selected.value?.groupId ?? '');
const colorEmptyLabel = computed(() =>
  selectedGroup.value?.color
    ? t('editor.inspector.groupColor')
    : t('editor.inspector.layerColor'),
);
const colorEmptyKind = computed<'layer' | 'color'>(() =>
  selectedGroup.value?.color ? 'color' : 'layer',
);
const colorEmptyColor = computed(() =>
  elementColorValue(selectedGroup.value?.color),
);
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
    return t('editor.inspector.component', {
      name: definition
        ? localizedComponentName(definition)
        : element.componentId,
    });
  }
  return t(`editor.inspector.kinds.${element.kind}`);
});
const isColorable = computed(() => {
  const kind = selected.value?.kind;
  return kind === 'trace' || kind === 'pin' || kind === 'dot';
});
const colorValue = computed(() => {
  const element = selected.value;
  if (
    !element ||
    (element.kind !== 'trace' &&
      element.kind !== 'pin' &&
      element.kind !== 'dot')
  ) {
    return undefined;
  }
  return element.color;
});
const isRotatable = computed(
  () => selected.value?.kind === 'component' || selected.value?.kind === 'text',
);
const canAlignTrace = computed(() => {
  const element = selected.value;
  return element?.kind === 'trace' && canToggleTraceAlignment(element);
});
const alignTitle = computed(() => {
  const element = selected.value;
  return element?.kind === 'trace' && getAlignmentAction(element) === 'mirror'
    ? t('editor.inspector.alignMirror')
    : t('editor.inspector.align');
});
const widthLabel = computed(() =>
  selected.value?.kind === 'pin'
    ? t('editor.inspector.pinWidth')
    : t('editor.inspector.traceWidth'),
);
const widthValue = computed(() => {
  const element = selected.value;
  const current = settings.value;
  if (!element || !current) {
    return 0;
  }
  if (element.kind === 'trace') {
    return getTraceWidthMm(element, current);
  }
  if (element.kind === 'pin') {
    return getPinPadGeometry(element, current).outlineWidthMm;
  }
  return 0;
});
const widthMax = computed(() => {
  const current = settings.value;
  if (!current) {
    return 20;
  }
  return selected.value?.kind === 'pin'
    ? Math.max(0.05, current.pinDiameterMm / 2)
    : 20;
});
const widthHint = computed(() =>
  selected.value?.kind === 'pin' ? t('editor.inspector.pinWidthHint') : '',
);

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

function onWidthChange(value: number): void {
  const element = selected.value;
  const current = settings.value;
  if (!element || !current) {
    return;
  }
  if (element.kind === 'trace') {
    const updated = { ...element };
    if (Math.abs(value - current.traceWidthMm) <= 1e-9) {
      delete updated.widthMm;
    } else {
      updated.widthMm = value;
    }
    editor.replaceElement(updated);
  } else if (element.kind === 'pin') {
    const updated = { ...element };
    if (Math.abs(value - getDefaultPinOutlineWidthMm(current)) <= 1e-9) {
      delete updated.outlineWidthMm;
    } else {
      updated.outlineWidthMm = value;
    }
    editor.replaceElement(updated);
  }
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

function onGroupChange(event: Event): void {
  const element = selected.value;
  if (!element) {
    return;
  }
  const groupId = (event.currentTarget as HTMLSelectElement).value;
  editor.setElementGroup(element.id, groupId || null);
}

function onColorChange(color: ElementColor | undefined): void {
  const element = selected.value;
  if (
    !element ||
    (element.kind !== 'trace' &&
      element.kind !== 'pin' &&
      element.kind !== 'dot') ||
    element.color === color
  ) {
    return;
  }
  const updated = { ...element };
  if (color === undefined) {
    delete updated.color;
  } else {
    updated.color = color;
  }
  editor.replaceElement(updated);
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

.element-inspector__width {
  margin-block-end: 0.5rem;
}

.element-inspector__group {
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
