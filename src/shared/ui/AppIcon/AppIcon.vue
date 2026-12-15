<template>
  <svg
    class="app-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <circle
      v-for="cx in dots"
      :key="cx"
      :cx="cx"
      cy="12"
      r="1.7"
      fill="currentColor"
      stroke="none"
    />
    <path
      v-for="(path, index) in paths"
      :key="index"
      :d="path"
    />
  </svg>
</template>

<script setup lang="ts">
/**
 * @fileoverview Линейная иконка из встроенного набора.
 */

import { computed } from 'vue';

import { ICON_DOTS, ICON_PATHS } from './icons';
import type { AppIconProps } from './props';

const props = withDefaults(defineProps<AppIconProps>(), {
  size: 18,
});

const dots = computed(() => ICON_DOTS[props.name] ?? []);
const paths = computed(() => ICON_PATHS[props.name]);
</script>
