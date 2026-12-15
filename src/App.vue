<template>
  <div class="app-shell">
    <a
      class="skip-link"
      href="#main-content"
    >
      {{ t('app.skipToContent') }}
    </a>
    <AppUpdatePrompt />
    <AppHeader />
    <main
      id="main-content"
      class="app-main"
    >
      <div
        v-if="schematicsStore.saveError"
        class="app-save-error"
        role="alert"
      >
        {{ schematicsStore.saveError }}
      </div>
      <RouterView />
    </main>
  </div>
</template>

<script setup lang="ts">
/**
 * @fileoverview Корневой компонент приложения.
 */

import { computed, onBeforeUnmount, onMounted, watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';

import { useSchematicsStore } from '@/entities/schematic/model/store';
import AppUpdatePrompt from '@/features/pwa-update/ui/AppUpdatePrompt/AppUpdatePrompt.vue';
import { formatDocumentTitle } from '@/shared/lib/document-title';
import AppHeader from '@/widgets/app-header/ui/AppHeader.vue';

const { t } = useI18n();
const route = useRoute();
const schematicsStore = useSchematicsStore();

const routeSchematicId = computed(() => {
  if (route.name !== 'schematic-editor' && route.name !== 'schematic-gcode') {
    return null;
  }
  const raw = route.params['id'];
  if (typeof raw === 'string') {
    return raw;
  }
  return Array.isArray(raw) ? (raw[0] ?? null) : null;
});

const documentTitle = computed(() => {
  const id = routeSchematicId.value;
  const name = id ? schematicsStore.getById(id)?.name : undefined;
  return formatDocumentTitle(name);
});

watchEffect(() => {
  document.title = documentTitle.value;
});

async function requestPersistence(): Promise<void> {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      await navigator.storage.persist();
    }
  } catch {
    // Постоянное хранилище — необязательное улучшение.
  }
}

function flushOnHide(): void {
  void schematicsStore.flushSaves();
}

function handleVisibilityChange(): void {
  if (document.visibilityState === 'hidden') {
    flushOnHide();
  }
}

onMounted(() => {
  void schematicsStore.loadAll();
  void requestPersistence();
  window.addEventListener('pagehide', flushOnHide);
  document.addEventListener('visibilitychange', handleVisibilityChange);
});

onBeforeUnmount(() => {
  window.removeEventListener('pagehide', flushOnHide);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
});
</script>

<style scoped>
.app-save-error {
  inline-size: min(100% - 2rem, var(--content-width));
  margin: 0 auto 1.5rem;
  padding: 0.75rem 1rem;
  border: 1px solid
    color-mix(in srgb, var(--color-danger) 45%, var(--color-border));
  border-radius: 0.5rem;
  background: var(--color-danger-soft);
  color: var(--color-danger);
  font-size: 0.9375rem;
}
</style>
