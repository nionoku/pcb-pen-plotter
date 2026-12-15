<template>
  <div class="page-container">
    <header class="gcode-page__header">
      <RouterLink
        class="icon-button gcode-page__back-link"
        :to="backRoute"
        :aria-label="backLabel"
      >
        <AppIcon
          name="arrow-left"
          :size="18"
        />
      </RouterLink>
      <h1>G-code</h1>
    </header>

    <div
      v-if="isLoading"
      class="gcode-page__state"
      role="status"
    >
      {{ t('common.loadingSchematic') }}
    </div>

    <div
      v-else-if="status === 'error'"
      class="notice notice--error"
      role="alert"
    >
      <div>
        <h2>{{ t('common.storageErrorTitle') }}</h2>
        <p>{{ loadError }}</p>
      </div>
      <button
        type="button"
        class="button-link"
        @click="retryLoad"
      >
        {{ t('common.retry') }}
      </button>
    </div>

    <div
      v-else-if="!schematic"
      class="notice"
    >
      <div>
        <h2>{{ t('common.schematicNotFoundTitle') }}</h2>
        <p>{{ t('common.schematicNotFoundDescription') }}</p>
      </div>
      <RouterLink
        class="button-link"
        :to="listRoute"
      >
        {{ t('common.backToList') }}
      </RouterLink>
    </div>

    <template v-else>
      <GcodeWorkspace :schematic="schematic" />
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * @fileoverview Экран G-code: настройки, предпросмотр и код.
 */

import { computed, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';

import { useSchematicsStore } from '@/entities/schematic/model/store';
import { schematicEditorRoute, schematicsListRoute } from '@/shared/lib/urls';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import GcodeWorkspace from '@/widgets/gcode-workspace/ui/GcodeWorkspace.vue';

const { t } = useI18n();
const route = useRoute();
const schematicsStore = useSchematicsStore();
const listRoute = schematicsListRoute();

const status = computed(() => schematicsStore.status);
const isLoading = computed(
  () => status.value === 'idle' || status.value === 'loading',
);
const loadError = computed(
  () => schematicsStore.loadError ?? t('common.unknownError'),
);

const id = computed(() => {
  const raw = route.params['id'];
  if (typeof raw === 'string') {
    return raw;
  }
  return Array.isArray(raw) ? (raw[0] ?? '') : '';
});

const schematic = computed(() => {
  const currentId = id.value;
  return currentId ? (schematicsStore.getById(currentId) ?? null) : null;
});

const backRoute = computed(() =>
  schematic.value ? schematicEditorRoute(schematic.value.id) : listRoute,
);
const backLabel = computed(() =>
  schematic.value ? t('gcodePage.backToSchematic') : t('gcodePage.backToAll'),
);

function retryLoad(): void {
  void schematicsStore.loadAll(true);
}

onBeforeUnmount(() => {
  void schematicsStore.flushSaves();
});
</script>

<style scoped>
.gcode-page__back-link {
  flex: none;
  text-decoration: none;
}

.gcode-page__state {
  color: var(--color-muted);
}

.gcode-page__header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-block-end: 1rem;
}

.gcode-page__header h1 {
  font-size: clamp(1.6rem, 4vw, 2.25rem);
  letter-spacing: -0.02em;
}

.gcode-page__header .hint {
  margin-block-start: 0.35rem;
}
</style>
