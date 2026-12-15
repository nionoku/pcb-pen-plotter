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
    {{ busy ? t('schematics.creating') : labelText }}
  </button>
</template>

<script setup lang="ts">
/**
 * @fileoverview Создание новой схемы и переход в редактор.
 */

import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';

import { useSchematicsStore } from '@/entities/schematic/model/store';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import { schematicEditorRoute } from '@/shared/lib/urls';

import type { CreateSchematicButtonProps } from './props';

const props = defineProps<CreateSchematicButtonProps>();

const { t } = useI18n();
const router = useRouter();
const schematicsStore = useSchematicsStore();
const busy = ref(false);
const labelText = computed(() => props.label ?? t('schematics.new'));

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
