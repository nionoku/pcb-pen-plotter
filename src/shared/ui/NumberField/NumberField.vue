<template>
  <div class="field">
    <label
      class="field__label"
      :for="inputId"
    >
      {{ label }}
    </label>
    <input
      :id="inputId"
      class="field__input"
      type="number"
      inputmode="decimal"
      :value="raw"
      :min="min"
      :max="max"
      :step="step ?? 'any'"
      :disabled="disabled"
      :aria-invalid="invalid ? 'true' : undefined"
      :aria-describedby="describedBy"
      @focus="handleFocus"
      @input="handleInput"
      @change="handleChange"
      @blur="handleBlur"
    />
    <p
      v-if="hint"
      :id="hintId"
      class="field__hint"
    >
      {{ hint }}
    </p>
    <p
      v-if="invalid"
      :id="errorId"
      class="field__error"
      aria-live="polite"
    >
      {{ errorMessage }}
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * @fileoverview Числовое поле с проверкой диапазона и необязательной
 * отложенной записью значения (режим commit).
 */

import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { roundNumber } from '@/shared/lib/geometry';

import type { NumberFieldProps } from './props';

const { t } = useI18n();
const props = withDefaults(defineProps<NumberFieldProps>(), {
  min: undefined,
  max: undefined,
  step: undefined,
  hint: '',
  disabled: false,
  live: true,
  precision: undefined,
});

const emit = defineEmits<{
  'update:modelValue': [value: number];
}>();

const generatedId = useId();
const inputId = computed(() => props.id ?? `number-${generatedId}`);
const hintId = computed(() => `${inputId.value}-hint`);
const errorId = computed(() => `${inputId.value}-error`);

const raw = ref(formatValue(props.modelValue));
const focused = ref(false);

function roundValue(value: number): number {
  return props.precision === undefined
    ? value
    : roundNumber(value, props.precision);
}

function formatValue(value: number): string {
  return Number.isFinite(value) ? String(roundValue(value)) : '';
}

const parsed = computed<number | null>(() => {
  const normalized = raw.value.trim().replace(',', '.');
  if (normalized === '') {
    return null;
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
});

const rangeError = computed<string | null>(() => {
  if (raw.value.trim() === '') {
    return null;
  }
  const value = parsed.value;
  if (value === null) {
    return t('numberField.enterNumber');
  }
  if (props.min !== undefined && value < props.min) {
    return t('numberField.minimum', { value: props.min });
  }
  if (props.max !== undefined && value > props.max) {
    return t('numberField.maximum', { value: props.max });
  }
  return null;
});

const invalid = computed(() => rangeError.value !== null);
const errorMessage = computed(() => rangeError.value ?? '');
const describedBy = computed(() => {
  const ids = [
    props.hint ? hintId.value : '',
    invalid.value ? errorId.value : '',
  ].filter(Boolean);
  return ids.length > 0 ? ids.join(' ') : undefined;
});

function emitIfValid(): void {
  const value = parsed.value;
  if (value === null || rangeError.value !== null) {
    return;
  }
  const rounded = roundValue(value);
  if (rounded !== props.modelValue) {
    emit('update:modelValue', rounded);
  }
}

function handleFocus(): void {
  focused.value = true;
}

function syncRaw(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLInputElement) {
    raw.value = target.value;
  }
}

function handleInput(event: Event): void {
  syncRaw(event);
  if (props.live) {
    emitIfValid();
  }
}

function handleChange(event: Event): void {
  syncRaw(event);
  emitIfValid();
}

function handleBlur(): void {
  focused.value = false;
  const value = parsed.value;
  if (value !== null && rangeError.value === null) {
    raw.value = formatValue(value);
    return;
  }
  raw.value = formatValue(props.modelValue);
}

watch(
  () => props.modelValue,
  value => {
    if (!focused.value) {
      raw.value = formatValue(value);
    }
  },
);
</script>
