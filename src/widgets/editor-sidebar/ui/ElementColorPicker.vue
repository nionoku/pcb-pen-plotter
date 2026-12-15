<template>
  <div class="field">
    <span class="field__label">{{ labelText }}</span>
    <button
      ref="triggerRef"
      type="button"
      class="button-link color-select__trigger"
      :aria-label="
        t('editor.inspector.colorValue', {
          label: labelText,
          color: selectedLabel,
        })
      "
      :aria-expanded="menuOpen"
      :aria-controls="menuId"
      :title="selectedLabel"
      :popovertarget="menuId"
    >
      <span
        class="color-select__swatch"
        :class="swatchClass"
        :style="swatchStyle"
        aria-hidden="true"
      ></span>
      <span class="color-select__value">{{ selectedLabel }}</span>
      <AppIcon
        name="chevron-down"
        :size="14"
      />
    </button>

    <div
      :id="menuId"
      ref="menuRef"
      class="color-select__menu"
      popover="auto"
      :aria-label="labelText"
      @toggle="onMenuToggle"
    >
      <fieldset class="color-picker">
        <legend class="visually-hidden">{{ labelText }}</legend>
        <div class="color-picker__options">
          <label
            class="color-picker__option"
            :class="{
              'color-picker__option--selected': modelValue === undefined,
            }"
            :title="emptyLabelText"
          >
            <input
              type="radio"
              :name="inputName"
              :checked="modelValue === undefined"
              @change="selectColor(undefined)"
            />
            <span
              class="color-picker__swatch"
              :class="swatchClass"
              :style="swatchStyle"
              aria-hidden="true"
            ></span>
            <span class="color-picker__name">{{ emptyLabelText }}</span>
          </label>
          <label
            v-for="color in ELEMENT_COLOR_PRESETS"
            :key="color.id"
            class="color-picker__option"
            :class="{
              'color-picker__option--selected': modelValue === color.id,
            }"
            :title="colorLabel(color.id)"
          >
            <input
              type="radio"
              :name="inputName"
              :checked="modelValue === color.id"
              @change="selectColor(color.id)"
            />
            <span
              class="color-picker__swatch"
              :style="{ '--swatch-color': color.value }"
              aria-hidden="true"
            ></span>
            <span class="color-picker__name">{{ colorLabel(color.id) }}</span>
          </label>
        </div>
      </fieldset>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * @fileoverview Выпадающий выбор цветового тона для пина, точки или трассы.
 */

import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';

import {
  ELEMENT_COLOR_PRESETS,
  type ElementColor,
} from '@/entities/schematic/model/element-colors';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';

interface ElementColorPickerProps {
  modelValue?: ElementColor;
  label?: string;
  emptyLabel?: string;
  emptyKind?: 'layer' | 'none' | 'color';
  emptyColor?: string;
}

const props = defineProps<ElementColorPickerProps>();
const emit = defineEmits<{
  'update:modelValue': [value: ElementColor | undefined];
}>();

const { t } = useI18n();
const inputName = `element-color-${useId()}`;
const menuId = `element-color-menu-${useId()}`;
const triggerRef = ref<HTMLButtonElement | null>(null);
const menuRef = ref<HTMLDivElement | null>(null);
const menuOpen = ref(false);

const selectedPreset = computed(() =>
  ELEMENT_COLOR_PRESETS.find(color => color.id === props.modelValue),
);
const labelText = computed(() => props.label ?? t('editor.inspector.color'));
const emptyLabelText = computed(
  () => props.emptyLabel ?? t('editor.inspector.layerColor'),
);
const emptyKind = computed(() => props.emptyKind ?? 'layer');
const selectedLabel = computed(() =>
  selectedPreset.value
    ? colorLabel(selectedPreset.value.id)
    : emptyLabelText.value,
);
const previewStyle = computed(() =>
  selectedPreset.value
    ? { '--swatch-color': selectedPreset.value.value }
    : undefined,
);
const swatchClass = computed(() => {
  if (selectedPreset.value) {
    return undefined;
  }
  return {
    'color-select__swatch--layer': emptyKind.value === 'layer',
    'color-select__swatch--none': emptyKind.value === 'none',
    'color-select__swatch--inherit': emptyKind.value === 'color',
    'color-picker__swatch--layer': emptyKind.value === 'layer',
    'color-picker__swatch--none': emptyKind.value === 'none',
    'color-picker__swatch--inherit': emptyKind.value === 'color',
  };
});
const swatchStyle = computed(() => {
  if (selectedPreset.value) {
    return previewStyle.value;
  }
  return emptyKind.value === 'color' && props.emptyColor
    ? { '--swatch-color': props.emptyColor }
    : undefined;
});

function colorLabel(color: ElementColor): string {
  return t(`editor.inspector.colors.${color}`);
}

function closeMenu(): void {
  menuRef.value?.hidePopover();
  triggerRef.value?.focus();
}

function selectColor(color: ElementColor | undefined): void {
  emit('update:modelValue', color);
  closeMenu();
}

function onMenuToggle(event: Event): void {
  const target = event.currentTarget;
  menuOpen.value =
    target instanceof HTMLElement && target.matches(':popover-open');
}
</script>

<style scoped>
.color-select__trigger {
  inline-size: 100%;
  justify-content: flex-start;
}

.color-select__swatch {
  flex: none;
  inline-size: 1rem;
  block-size: 1rem;
  border: 1px solid var(--color-border);
  border-radius: 50%;
  background: var(--swatch-color);
}

.color-select__swatch--layer,
.color-select__swatch--inherit,
.color-select__swatch--none {
  background:
    linear-gradient(
      135deg,
      transparent 44%,
      var(--color-muted) 44%,
      var(--color-muted) 56%,
      transparent 56%
    ),
    var(--swatch-color, var(--color-surface));
}

.color-select__swatch--layer {
  background:
    linear-gradient(
      135deg,
      transparent 44%,
      var(--color-muted) 44%,
      var(--color-muted) 56%,
      transparent 56%
    ),
    var(--pcb-layout);
}

.color-select__value {
  flex: 1;
  min-inline-size: 0;
  overflow: hidden;
  text-align: start;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.color-select__menu {
  inline-size: fit-content;
  max-inline-size: calc(100vw - 2rem);
  max-block-size: calc(100dvh - 5rem);
  margin: 0;
  padding: 0.35rem;
  overflow: auto;
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
  background: var(--color-surface);
  color: var(--color-text);
  box-shadow: 0 12px 32px rgb(0 0 0 / 18%);
}

@supports (position-area: block-end) {
  .color-select__menu {
    position-area: block-end span-inline-start;
    position-try-fallbacks:
      flip-block,
      flip-inline,
      flip-block flip-inline;
    inline-size: anchor-size(inline);
    margin-block-start: 0.35rem;
    inset: auto;
  }
}

@supports not (position-area: block-end) {
  .color-select__menu {
    position: fixed;
    inset-block: 5rem auto;
    inset-inline: 1rem auto;
    margin: 0;
  }
}

.color-picker {
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.color-picker__options {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.1rem;
}

.color-picker__option {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 0.35rem;
  min-inline-size: 0;
  min-block-size: 1.75rem;
  padding: 0.2rem 0.35rem;
  border-radius: 0.25rem;
  font-size: 0.8125rem;
  cursor: pointer;
}

.color-picker__option--selected {
  background: var(--color-accent-soft);
}

.color-picker__option input {
  flex: none;
  inline-size: 0.875rem;
  block-size: 0.875rem;
  margin: 0;
  accent-color: var(--color-accent);
}

.color-picker__swatch {
  flex: none;
  inline-size: 0.875rem;
  block-size: 0.875rem;
  border: 1px solid var(--color-border);
  border-radius: 50%;
  background: var(--swatch-color);
}

.color-picker__name {
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.color-picker__swatch--layer,
.color-picker__swatch--inherit,
.color-picker__swatch--none {
  background:
    linear-gradient(
      135deg,
      transparent 44%,
      var(--color-muted) 44%,
      var(--color-muted) 56%,
      transparent 56%
    ),
    var(--swatch-color, var(--color-surface));
}

.color-picker__swatch--layer {
  background:
    linear-gradient(
      135deg,
      transparent 44%,
      var(--color-muted) 44%,
      var(--color-muted) 56%,
      transparent 56%
    ),
    var(--pcb-layout);
}
</style>
