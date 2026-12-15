<template>
  <button
    type="button"
    class="button-link button-link--primary"
    :disabled="busy"
    @click="create"
  >
    <AppIcon
      name="plus"
      :size="18"
    />
    {{ busy ? 'Создание…' : label }}
  </button>
</template>

<script setup lang="ts">
/**
 * @fileoverview Создание новой схемы и переход в редактор.
 */

import { ref } from 'vue';
import { useRouter } from 'vue-router';

import { useSchematicsStore } from '@/entities/schematic/model/store';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import { schematicEditorRoute } from '@/shared/lib/urls';

import type { CreateSchematicButtonProps } from './props';

withDefaults(defineProps<CreateSchematicButtonProps>(), {
  label: 'Новая схема',
});

const router = useRouter();
const schematicsStore = useSchematicsStore();
const busy = ref(false);

async function create(): Promise<void> {
  if (busy.value) {
    return;
  }
  busy.value = true;
  try {
    const schematic = await schematicsStore.createNewSchematic();
    await router.push(schematicEditorRoute(schematic.id));
  } finally {
    busy.value = false;
  }
}
</script>
