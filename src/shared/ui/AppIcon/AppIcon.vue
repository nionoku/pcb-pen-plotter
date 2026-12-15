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

import { ICON_PATHS } from './icons';
import type { AppIconProps } from './props';

const props = withDefaults(defineProps<AppIconProps>(), {
  size: 18,
});

const paths = computed(() => ICON_PATHS[props.name]);
</script>
