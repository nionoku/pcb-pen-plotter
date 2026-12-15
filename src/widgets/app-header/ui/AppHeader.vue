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
      <nav
        class="app-header__nav"
        aria-label="Основная навигация"
      >
        <RouterLink
          class="button-link"
          to="/"
        >
          Схемы
        </RouterLink>
      </nav>
    </div>
  </header>
</template>

<script setup lang="ts">
/**
 * @fileoverview Шапка приложения.
 */

const logoUrl = `${import.meta.env.BASE_URL}favicon.svg`;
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

.app-header__nav {
  display: flex;
  gap: 0.75rem;
}
</style>
