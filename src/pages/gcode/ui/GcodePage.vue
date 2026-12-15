<template>
  <div class="page-container">
    <p class="gcode-page__back">
      <RouterLink
        class="gcode-page__back-link"
        :to="backRoute"
      >
        <AppIcon
          name="arrow-left"
          :size="16"
        />
        {{ backLabel }}
      </RouterLink>
    </p>

    <div
      v-if="isLoading"
      class="gcode-page__state"
      role="status"
    >
      Загрузка схемы…
    </div>

    <div
      v-else-if="status === 'error'"
      class="notice notice--error"
      role="alert"
    >
      <div>
        <h2>Не удалось открыть хранилище</h2>
        <p>{{ loadError }}</p>
      </div>
      <button
        type="button"
        class="button-link"
        @click="retryLoad"
      >
        Повторить
      </button>
    </div>

    <div
      v-else-if="!schematic"
      class="notice"
    >
      <div>
        <h2>Схема не найдена</h2>
        <p>Возможно, она была удалена или находится в другом браузере.</p>
      </div>
      <RouterLink
        class="button-link"
        :to="listRoute"
      >
        К списку
      </RouterLink>
    </div>

    <template v-else>
      <header class="gcode-page__header">
        <h1>G-code</h1>
        <p class="hint">
          Схема «{{ schematic.name }}». Изменения настроек сразу пересчитывают
          код и сохраняются в OPFS.
        </p>
      </header>
      <GcodeWorkspace :schematic="schematic" />
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * @fileoverview Экран G-code: настройки, код и отправка на плоттер.
 */

import { computed, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';

import { useSchematicsStore } from '@/entities/schematic/model/store';
import { schematicEditorRoute, schematicsListRoute } from '@/shared/lib/urls';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import GcodeWorkspace from '@/widgets/gcode-workspace/ui/GcodeWorkspace.vue';

const route = useRoute();
const schematicsStore = useSchematicsStore();
const listRoute = schematicsListRoute();

const status = computed(() => schematicsStore.status);
const isLoading = computed(
  () => status.value === 'idle' || status.value === 'loading',
);
const loadError = computed(
  () => schematicsStore.loadError ?? 'Неизвестная ошибка.',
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
const backLabel = computed(() => (schematic.value ? 'К схеме' : 'Все схемы'));

function retryLoad(): void {
  void schematicsStore.loadAll(true);
}

onBeforeUnmount(() => {
  void schematicsStore.flushSaves();
});
</script>

<style scoped>
.gcode-page__back {
  margin-block-end: 0.75rem;
}

.gcode-page__back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-block-size: 2.5rem;
  color: var(--color-muted);
  font-size: 0.9375rem;
  text-decoration: none;
}

.gcode-page__back-link:hover {
  color: var(--color-accent);
}

.gcode-page__state {
  color: var(--color-muted);
}

.gcode-page__header {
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
