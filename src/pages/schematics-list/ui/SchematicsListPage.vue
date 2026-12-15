<template>
  <div class="page-container">
    <header class="page-header">
      <div>
        <h1>{{ t('schematics.title') }}</h1>
      </div>
      <div
        v-if="showHeaderCreate"
        class="page-actions"
      >
        <CreateSchematicButton />
      </div>
    </header>

    <div
      v-if="isLoading"
      class="schematics-page__status"
      role="status"
    >
      {{ t('schematics.loading') }}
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

    <template v-else-if="status === 'ready'">
      <details
        v-if="loadWarnings.length > 0"
        class="load-warnings"
      >
        <summary>
          {{ t('schematics.loadWarnings', { count: loadWarnings.length }) }}
        </summary>
        <ul>
          <li
            v-for="(warning, index) in loadWarnings"
            :key="index"
          >
            {{ warning }}
          </li>
        </ul>
      </details>

      <div
        v-if="isEmpty"
        class="schematics-page__empty"
      >
        <h2>{{ t('schematics.emptyTitle') }}</h2>
        <p>{{ t('schematics.emptyDescription') }}</p>
        <CreateSchematicButton />
      </div>

      <template v-else>
        <search class="schematics-search">
          <form
            action="/"
            method="get"
            role="search"
            @submit.prevent
          >
            <label
              class="visually-hidden"
              :for="searchId"
            >
              {{ t('schematics.searchLabel') }}
            </label>
            <span class="schematics-search__icon">
              <AppIcon
                name="search"
                :size="17"
              />
            </span>
            <input
              :id="searchId"
              v-model="query"
              class="field__input schematics-search__input"
              type="search"
              name="query"
              :placeholder="t('schematics.searchPlaceholder')"
              autocomplete="off"
            />
          </form>
        </search>

        <p
          v-if="filteredSchematics.length === 0"
          class="schematics-page__no-results"
          role="status"
        >
          {{ t('schematics.noResults', { query: query.trim() }) }}
        </p>

        <ol
          v-else
          class="schematics-list"
        >
          <li
            v-for="schematic in filteredSchematics"
            :key="schematic.id"
          >
            <SchematicCard
              :schematic="schematic"
              @rename="openRename(schematic)"
              @duplicate="duplicate(schematic)"
              @delete="openDelete(schematic)"
            />
          </li>
        </ol>
      </template>
    </template>

    <p
      class="visually-hidden"
      role="status"
      aria-live="polite"
    >
      {{ actionMessage }}
    </p>

    <AppDialog
      v-model:open="renameOpen"
      :title="t('schematics.renameDialog.title')"
      :close-on-backdrop="false"
    >
      <form
        class="schematics-dialog"
        @submit.prevent="submitRename"
      >
        <div class="field">
          <label
            class="field__label"
            :for="renameInputId"
          >
            {{ t('schematics.renameDialog.name') }}
          </label>
          <input
            :id="renameInputId"
            v-model="renameValue"
            class="field__input"
            type="text"
            name="name"
            maxlength="120"
            autocomplete="off"
            autofocus
            required
          />
        </div>
        <p
          v-if="renameError"
          class="form-error"
          role="alert"
        >
          {{ renameError }}
        </p>
        <div class="dialog-actions">
          <button
            type="button"
            class="button-link"
            @click="renameOpen = false"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="submit"
            class="button-link button-link--primary"
          >
            {{ t('common.save') }}
          </button>
        </div>
      </form>
    </AppDialog>

    <ConfirmDialog
      v-model:open="deleteOpen"
      :title="t('schematics.deleteDialog.title')"
      :message="deleteMessage"
      :confirm-label="t('schematics.deleteDialog.confirm')"
      danger
      :busy="deleteBusy"
      :error="deleteError"
      @confirm="confirmDelete"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * @fileoverview Список схем, поиск и управление документами.
 */

import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';

import SchematicCard from '@/entities/schematic/ui/SchematicCard/SchematicCard.vue';
import { useSchematicsStore } from '@/entities/schematic/model/store';
import CreateSchematicButton from '@/features/manage-schematics/ui/CreateSchematicButton/CreateSchematicButton.vue';
import AppDialog from '@/shared/ui/AppDialog/AppDialog.vue';
import ConfirmDialog from '@/shared/ui/ConfirmDialog/ConfirmDialog.vue';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';

import type { Schematic } from '@/entities/schematic/model/types';

const { t, locale } = useI18n();
const schematicsStore = useSchematicsStore();
const query = ref('');
const actionMessage = ref('');
const searchId = `schematics-search-${useId()}`;
const renameInputId = `schematics-rename-${useId()}`;

const renameOpen = ref(false);
const renameTargetId = ref<string | null>(null);
const renameValue = ref('');
const renameError = ref('');

const deleteOpen = ref(false);
const deleteTargetId = ref<string | null>(null);
const deleteBusy = ref(false);
const deleteError = ref<string | null>(null);

const status = computed(() => schematicsStore.status);
const isLoading = computed(
  () => status.value === 'idle' || status.value === 'loading',
);
const isEmpty = computed(() => schematicsStore.isEmpty);
const loadError = computed(
  () => schematicsStore.loadError ?? t('common.unknownError'),
);
const loadWarnings = computed(() => schematicsStore.loadWarnings);
const showHeaderCreate = computed(
  () => status.value === 'ready' && !isEmpty.value,
);

const filteredSchematics = computed(() => {
  const normalized = query.value.trim().toLocaleLowerCase(locale.value);
  if (!normalized) {
    return schematicsStore.sortedSchematics;
  }
  return schematicsStore.sortedSchematics.filter(schematic =>
    schematic.name.toLocaleLowerCase(locale.value).includes(normalized),
  );
});

const deleteTarget = computed(() =>
  schematicsStore.schematics.find(
    schematic => schematic.id === deleteTargetId.value,
  ),
);
const deleteMessage = computed(() =>
  deleteTarget.value
    ? t('schematics.deleteDialog.message', {
        name: deleteTarget.value.name,
      })
    : t('schematics.deleteDialog.messageFallback'),
);

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : t('common.unknownError');
}

function retryLoad(): void {
  void schematicsStore.loadAll(true);
}

function openRename(schematic: Schematic): void {
  renameTargetId.value = schematic.id;
  renameValue.value = schematic.name;
  renameError.value = '';
  renameOpen.value = true;
}

function submitRename(): void {
  const name = renameValue.value.trim();
  const id = renameTargetId.value;
  if (!id) {
    renameOpen.value = false;
    return;
  }
  if (!name) {
    renameError.value = t('schematics.renameDialog.nameRequired');
    return;
  }
  schematicsStore.renameSchematic(id, name);
  renameOpen.value = false;
  actionMessage.value = t('schematics.messages.renamed');
}

function duplicate(schematic: Schematic): void {
  void schematicsStore.duplicateSchematic(schematic.id).then(copy => {
    if (copy) {
      actionMessage.value = t('schematics.messages.duplicated', {
        name: copy.name,
      });
    }
  });
}

function openDelete(schematic: Schematic): void {
  deleteTargetId.value = schematic.id;
  deleteError.value = null;
  deleteOpen.value = true;
}

async function confirmDelete(): Promise<void> {
  const id = deleteTargetId.value;
  if (!id || deleteBusy.value) {
    return;
  }
  deleteBusy.value = true;
  deleteError.value = null;
  try {
    await schematicsStore.removeSchematic(id);
    deleteOpen.value = false;
    deleteTargetId.value = null;
    actionMessage.value = t('schematics.messages.deleted');
  } catch (error) {
    deleteError.value = describeError(error);
  } finally {
    deleteBusy.value = false;
  }
}
</script>

<style scoped>
.schematics-page__lead {
  margin-block-start: 0.4rem;
  color: var(--color-muted);
  font-size: 0.9375rem;
}

.schematics-page__status,
.schematics-page__no-results {
  color: var(--color-muted);
}

.schematics-page__empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
  padding-block: 2rem;
}

.schematics-page__empty h2 {
  font-size: 1.35rem;
}

.schematics-page__empty p {
  max-inline-size: 40rem;
  color: var(--color-muted);
}

.load-warnings {
  margin-block-end: 1rem;
  padding: 0.6rem 0.9rem;
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
  background: var(--color-warning-soft);
  font-size: 0.875rem;
}

.load-warnings summary {
  cursor: pointer;
}

.load-warnings ul {
  margin-block-start: 0.5rem;
}

.schematics-search {
  margin-block-end: 1rem;
}

.schematics-search form {
  position: relative;
}

.schematics-search__icon {
  position: absolute;
  inset-block-start: 50%;
  inset-inline-start: 0.7rem;
  color: var(--color-muted);
  transform: translateY(-50%);
  pointer-events: none;
}

.schematics-search__input {
  padding-inline-start: 2.25rem;
}

.schematics-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.schematics-dialog {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
</style>
