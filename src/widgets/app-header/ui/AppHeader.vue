<template>
  <header class="app-header">
    <div class="app-header__inner">
      <RouterLink
        class="app-header__brand"
        to="/"
      >
        <img
          class="app-header__logo"
          :src="logoUrl"
          width="24"
          height="24"
          alt=""
        />
        <span>PCB Pen Plotter</span>
      </RouterLink>

      <div class="app-header__actions">
        <button
          type="button"
          class="button-link app-header__menu"
          :aria-label="t('app.menu')"
          :title="t('app.menu')"
          :popovertarget="menuId"
        >
          <AppIcon
            name="more"
            :size="18"
          />
        </button>
        <div
          :id="menuId"
          ref="menuRef"
          class="app-menu"
          popover="auto"
          :aria-label="t('app.menu')"
          @toggle="onMenuToggle"
        >
          <button
            type="button"
            class="app-menu__item"
            :disabled="!canExport"
            @click="exportAllLayouts"
          >
            <AppIcon
              name="download"
              :size="18"
            />
            {{ t('app.export') }}
          </button>
          <InstallAppButton />
          <p
            v-if="exportError"
            class="app-menu__error"
            role="alert"
          >
            {{ exportError }}
          </p>
        </div>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
/**
 * @fileoverview Шапка приложения, экспорт схем и установка PWA.
 */

import { computed, ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';

import { useSchematicsStore } from '@/entities/schematic/model/store';
import { buildSchematicsArchive } from '@/features/export-schematic/model/export-schematics';
import InstallAppButton from '@/features/pwa-install/ui/InstallAppButton/InstallAppButton.vue';
import { downloadBlobFile } from '@/shared/lib/download';
import AppIcon from '@/shared/ui/AppIcon/AppIcon.vue';

const { t } = useI18n();
const logoUrl = `${import.meta.env.BASE_URL}favicon.svg`;
const schematicsStore = useSchematicsStore();
const menuId = `app-menu-${useId()}`;
const menuRef = ref<HTMLDivElement | null>(null);
const exporting = ref(false);
const exportError = ref('');

const canExport = computed(
  () =>
    schematicsStore.status === 'ready' &&
    schematicsStore.schematics.length > 0 &&
    !exporting.value,
);

function closeMenu(): void {
  const menu = menuRef.value;
  if (menu && typeof menu.hidePopover === 'function') {
    menu.hidePopover();
  }
}

function onMenuToggle(event: Event): void {
  const target = event.currentTarget;
  if (target instanceof HTMLElement && target.matches(':popover-open')) {
    exportError.value = '';
  }
}

function exportAllLayouts(): void {
  if (!canExport.value) {
    return;
  }
  exporting.value = true;
  exportError.value = '';
  try {
    const archive = buildSchematicsArchive(schematicsStore.sortedSchematics);
    const bytes = Uint8Array.from(archive.bytes);
    downloadBlobFile(
      archive.fileName,
      new Blob([bytes], { type: 'application/zip' }),
    );
    closeMenu();
  } catch (error) {
    exportError.value =
      error instanceof Error ? error.message : t('app.exportError');
  } finally {
    exporting.value = false;
  }
}
</script>

<style scoped>
.app-header {
  border-block-end: 1px solid var(--color-border);
  background: color-mix(in srgb, var(--color-bg) 92%, transparent);
}

.app-header__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  inline-size: min(100% - 2rem, var(--wide-content-width));
  margin-inline: auto;
  padding-block: 0.75rem;
}

.app-header__brand {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.125rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  text-decoration: none;
}

.app-header__logo {
  inline-size: 1.5rem;
  block-size: 1.5rem;
}

.app-header__actions {
  display: flex;
  align-items: center;
}

.app-header__menu {
  inline-size: 2.5rem;
  padding: 0;
  justify-content: center;
}

.app-menu {
  inline-size: min(14rem, calc(100vw - 2rem));
  max-block-size: calc(100dvh - 5rem);
  margin: 0;
  padding: 0.35rem;
  overflow: auto;
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
  background: var(--color-surface);
  color: var(--color-text);
  box-shadow: 0 12px 32px rgb(0 0 0 / 18%);
}

@supports (position-area: block-end) {
  .app-menu {
    position-area: block-end span-inline-end;
    position-try-fallbacks:
      flip-block,
      flip-inline,
      flip-block flip-inline;
    margin-block-start: 0.35rem;
    inset: auto;
  }
}

@supports not (position-area: block-end) {
  .app-menu {
    position: fixed;
    inset-block: 4.25rem auto;
    inset-inline: auto 1rem;
    margin: 0;
  }
}

.app-menu__item {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  inline-size: 100%;
  min-block-size: 2.5rem;
  padding: 0.55rem 0.6rem;
  border: 0;
  border-radius: 0.25rem;
  background: transparent;
  color: var(--color-text);
  font: inherit;
  text-align: start;
  white-space: nowrap;
  cursor: pointer;
}

.app-menu__item:hover:not(:disabled) {
  background: var(--color-accent-soft);
}

.app-menu__item:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.app-menu__error {
  max-inline-size: 15rem;
  margin: 0.35rem 0.25rem 0;
  color: var(--color-danger);
  font-size: 0.75rem;
}
</style>
