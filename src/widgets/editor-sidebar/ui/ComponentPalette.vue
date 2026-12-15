<template>
  <section
    class="editor-panel"
    :aria-labelledby="titleId"
  >
    <h2 :id="titleId">{{ t('editor.components.title') }}</h2>
    <search
      class="component-search"
      :aria-label="t('editor.components.search')"
    >
      <div class="field">
        <input
          v-model="query"
          class="field__input"
          type="search"
          name="component-search"
          :placeholder="t('editor.components.searchPlaceholder')"
          autocomplete="off"
          autocapitalize="none"
          autocorrect="off"
          spellcheck="false"
          inputmode="search"
          enterkeyhint="search"
          :aria-controls="resultsId"
        />
      </div>
    </search>
    <div
      :id="resultsId"
      class="component-palette__results"
    >
      <div
        v-for="group in groups"
        :key="group.category"
        class="component-palette__group"
      >
        <h3>{{ group.label }}</h3>
        <div class="component-palette">
          <button
            v-for="component in group.items"
            :key="component.id"
            type="button"
            class="component-palette__button"
            :class="{
              'component-palette__button--active':
                editor.tool === 'component' &&
                editor.armedComponentId === component.id,
            }"
            :aria-pressed="
              editor.tool === 'component' &&
              editor.armedComponentId === component.id
            "
            :title="
              t('editor.components.cardTitle', {
                description: component.displayDescription,
              })
            "
            draggable="true"
            @click="editor.armComponent(component.id)"
            @dragstart="handleDragStart($event, component.id)"
          >
            <span class="component-palette__preview">
              <ComponentPreview :component="component" />
            </span>
            <span class="component-palette__name">{{
              component.displayName
            }}</span>
          </button>
        </div>
      </div>
      <p
        v-if="!hasResults"
        class="hint component-palette__empty"
        role="status"
      >
        {{
          query.trim()
            ? t('editor.components.noResults')
            : t('editor.components.empty')
        }}
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
/**
 * @fileoverview Библиотека компонентов в боковой панели.
 */

import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';

import { listComponents } from '@/entities/component/model/registry';
import {
  componentCategoryLabel,
  localizedComponentDescription,
  localizedComponentName,
} from '@/entities/component/lib/localized-component';
import type {
  ComponentCategory,
  ComponentDefinition,
} from '@/entities/component/model/types';
import ComponentPreview from '@/entities/component/ui/ComponentPreview/ComponentPreview.vue';
import { useEditorStore } from '@/features/edit-schematic/model/editor-store';

const { t, locale } = useI18n();
const editor = useEditorStore();
const titleId = `editor-components-${useId()}`;
const resultsId = `component-results-${useId()}`;
const query = ref('');

const CATEGORY_ORDER: ComponentCategory[] = [
  'passive',
  'ic',
  'module',
  'connector',
  'other',
];

interface PaletteComponent extends ComponentDefinition {
  displayName: string;
  displayDescription: string;
}

interface ComponentGroup {
  category: ComponentCategory;
  label: string;
  items: PaletteComponent[];
}

const components = computed<PaletteComponent[]>(() =>
  listComponents()
    .map(component => ({
      ...component,
      displayName: localizedComponentName(component),
      displayDescription: localizedComponentDescription(component),
    }))
    .sort((first, second) =>
      first.displayName.localeCompare(second.displayName, locale.value),
    ),
);

function normalizeSearch(value: string): string {
  return value.toLocaleLowerCase(locale.value).replaceAll('ё', 'е');
}

function matchesQuery(
  component: PaletteComponent,
  tokens: readonly string[],
): boolean {
  if (tokens.length === 0) {
    return true;
  }
  const haystack = normalizeSearch(
    [
      component.name,
      component.displayName,
      component.id,
      component.description,
      component.displayDescription,
      componentCategoryLabel(component.category),
      ...(component.tags ?? []),
    ].join(' '),
  );
  return tokens.every(token => haystack.includes(token));
}

const tokens = computed(() =>
  normalizeSearch(query.value).trim().split(/\s+/).filter(Boolean),
);

const groups = computed<ComponentGroup[]>(() =>
  CATEGORY_ORDER.map(category => ({
    category,
    label: componentCategoryLabel(category),
    items: components.value.filter(
      component =>
        component.category === category &&
        matchesQuery(component, tokens.value),
    ),
  })).filter(group => group.items.length > 0),
);

const hasResults = computed(() => groups.value.length > 0);

function handleDragStart(event: DragEvent, componentId: string): void {
  if (!event.dataTransfer) {
    return;
  }
  event.dataTransfer.setData('application/x-pcb-component', componentId);
  event.dataTransfer.setData('text/plain', componentId);
  event.dataTransfer.effectAllowed = 'copy';
}
</script>

<style scoped>
.component-search {
  display: block;
  margin-block-end: 1.5rem;
}

.component-palette__intro {
  margin-block-end: 0.6rem;
}

.component-palette__group + .component-palette__group {
  margin-block-start: 0.75rem;
}

.component-palette {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1rem;
  margin-block-start: 0.4rem;
}

.component-palette__button {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.35rem;
  border: 1px solid var(--color-border);
  border-radius: 0.375rem;
  background: var(--color-surface);
  color: var(--color-text);
  cursor: grab;
  text-align: start;
}

.component-palette__button:hover {
  border-color: var(--color-accent);
}

.component-palette__button--active {
  border-color: var(--color-accent);
  background: var(--color-accent-soft);
}

.component-palette__preview {
  display: block;
  block-size: 3.5rem;
  padding: 0.25rem;
  border: 1px solid var(--color-border);
  border-radius: 0.25rem;
  background: var(--pcb-board);
}

.component-palette__name {
  font-size: 0.75rem;
  line-height: 1.25;
}

.component-palette__empty {
  margin: 0;
}
</style>
