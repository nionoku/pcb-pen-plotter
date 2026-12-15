<template>
  <div class="page-container page-container--wide">
    <p class="editor-page__back">
      <RouterLink
        class="editor-page__back-link"
        :to="listRoute"
      >
        <AppIcon
          name="arrow-left"
          :size="16"
        />
        Все схемы
      </RouterLink>
    </p>

    <div
      v-if="isLoading"
      class="editor-page__state"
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
        <p>
          Возможно, она была удалена или находится в другом браузере. Схемы
          хранятся в OPFS этого браузера.
        </p>
      </div>
      <RouterLink
        class="button-link"
        :to="listRoute"
      >
        К списку
      </RouterLink>
    </div>

    <template v-else>
      <header class="editor-page__header">
        <div class="editor-page__heading">
          <button
            type="button"
            class="icon-button editor-page__properties-button"
            aria-label="Название и настройки схемы"
            title="Название и настройки"
            aria-haspopup="dialog"
            @click="propertiesOpen = true"
          >
            <AppIcon
              name="edit"
              :size="18"
            />
          </button>
          <h1>{{ schematic.name }}</h1>
        </div>
        <div class="page-actions">
          <div
            class="editor-page__history"
            role="group"
            aria-label="История изменений"
          >
            <button
              type="button"
              class="icon-button"
              aria-label="Отменить"
              title="Отменить (Ctrl+Z)"
              :disabled="!editor.canUndo"
              @click="editor.undo()"
            >
              <AppIcon
                name="undo"
                :size="18"
              />
            </button>
            <button
              type="button"
              class="icon-button"
              aria-label="Повторить"
              title="Повторить (Ctrl+Shift+Z)"
              :disabled="!editor.canRedo"
              @click="editor.redo()"
            >
              <AppIcon
                name="redo"
                :size="18"
              />
            </button>
          </div>
          <button
            type="button"
            class="button-link"
            @click="downloadSvg"
          >
            <AppIcon
              name="download"
              :size="17"
            />
            Скачать SVG
          </button>
          <RouterLink
            class="button-link button-link--primary"
            :to="gcodeRoute"
          >
            G-code
            <AppIcon
              name="arrow-right"
              :size="17"
            />
          </RouterLink>
        </div>
      </header>

      <div class="editor-layout">
        <EditorSidebar />
        <SchematicCanvas />
        <ElementInspectorSidebar />
      </div>

      <SchematicPropertiesDialog
        v-model:open="propertiesOpen"
        :schematic-id="schematic.id"
        :initial-name="schematic.name"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * @fileoverview Экран редактирования схемы.
 */

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import { useSchematicsStore } from '@/entities/schematic/model/store';
import { useEditorStore } from '@/features/edit-schematic/model/editor-store';
import { downloadSchematicSvg } from '@/features/export-schematic/model/download-schematic';
import { isEditableTarget, isModalDialogOpen } from '@/shared/lib/keyboard';
import { schematicGcodeRoute, schematicsListRoute } from '@/shared/lib/urls';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';
import EditorSidebar from '@/widgets/editor-sidebar/ui/EditorSidebar.vue';
import ElementInspectorSidebar from '@/widgets/editor-sidebar/ui/ElementInspectorSidebar.vue';
import SchematicPropertiesDialog from '@/widgets/editor-sidebar/ui/SchematicPropertiesDialog.vue';
import SchematicCanvas from '@/widgets/schematic-canvas/ui/SchematicCanvas.vue';

const route = useRoute();
const schematicsStore = useSchematicsStore();
const editor = useEditorStore();

const listRoute = schematicsListRoute();
const propertiesOpen = ref(false);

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
  const found = currentId ? schematicsStore.getById(currentId) : undefined;
  return found ?? null;
});

const gcodeRoute = computed(() =>
  schematic.value ? schematicGcodeRoute(schematic.value.id) : listRoute,
);

watch(
  id,
  newId => {
    if (newId) {
      editor.activate(newId);
    }
    propertiesOpen.value = false;
  },
  { immediate: true },
);

function retryLoad(): void {
  void schematicsStore.loadAll(true);
}

function downloadSvg(): void {
  const current = schematic.value;
  if (current) {
    downloadSchematicSvg(current);
  }
}

function handleKeyDown(event: KeyboardEvent): void {
  if (
    event.defaultPrevented ||
    isEditableTarget(event.target) ||
    isModalDialogOpen()
  ) {
    return;
  }
  const key = event.key.toLowerCase();
  const hasCommand = event.ctrlKey || event.metaKey;
  if (hasCommand) {
    if (key === 'z') {
      event.preventDefault();
      if (event.shiftKey) {
        editor.redo();
      } else {
        editor.undo();
      }
    } else if (key === 'y') {
      event.preventDefault();
      editor.redo();
    }
    return;
  }
  if (event.altKey || event.shiftKey) {
    return;
  }
  switch (key) {
    case 'v': {
      editor.setTool('select');
      break;
    }
    case 'l': {
      editor.setTool('trace');
      break;
    }
    case 'p': {
      editor.setTool('pin');
      break;
    }
    case 'd': {
      editor.setTool('dot');
      break;
    }
    case 't': {
      editor.setTool('text');
      break;
    }
    case 'j': {
      editor.setTool('jumper');
      break;
    }
    case 'r': {
      editor.rotateSelected();
      break;
    }
    case 'delete':
    case 'backspace': {
      event.preventDefault();
      editor.deleteSelected();
      break;
    }
    case 'escape': {
      if (editor.tool !== 'select' || editor.selectedId) {
        event.preventDefault();
        editor.setTool('select');
        editor.clearSelection();
      }
      break;
    }
    default: {
      return;
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyDown);
  void schematicsStore.flushSaves();
  editor.reset();
});
</script>

<style scoped>
.editor-page__back {
  margin-block-end: 0.75rem;
}

.editor-page__back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-block-size: 2.5rem;
  color: var(--color-muted);
  font-size: 0.9375rem;
  text-decoration: none;
}

.editor-page__back-link:hover {
  color: var(--color-accent);
}

.editor-page__state {
  color: var(--color-muted);
}

.editor-page__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-block-end: 1rem;
}

.editor-page__heading {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  column-gap: 0.5rem;
  min-inline-size: 0;
}

.editor-page__properties-button {
  grid-row: 1;
  grid-column: 1;
  align-self: center;
}

.editor-page__heading h1 {
  grid-row: 1;
  grid-column: 2;
  font-size: clamp(1.5rem, 3vw, 2rem);
  letter-spacing: -0.02em;
}

.editor-page__heading .hint {
  grid-row: 2;
  grid-column: 2;
  margin-block-start: 0.35rem;
}

.editor-page__history {
  display: flex;
  gap: 0.15rem;
  padding: 0.1rem;
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
}

.editor-layout {
  display: grid;
  grid-template-columns: 1fr 3fr 1fr;
  align-items: start;
  gap: 1rem;
}

@media (width <=64rem) {
  .editor-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
