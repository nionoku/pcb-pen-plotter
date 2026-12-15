import { createRouter, createWebHistory } from 'vue-router';

import GcodePage from '@/pages/gcode/ui/GcodePage.vue';
import SchematicEditorPage from '@/pages/schematic-editor/ui/SchematicEditorPage.vue';
import SchematicsListPage from '@/pages/schematics-list/ui/SchematicsListPage.vue';

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'schematics-list',
      component: SchematicsListPage,
    },
    {
      path: '/schematic/:id/edit',
      name: 'schematic-editor',
      component: SchematicEditorPage,
    },
    {
      path: '/schematic/:id/gcode',
      name: 'schematic-gcode',
      component: GcodePage,
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      redirect: { name: 'schematics-list' },
    },
  ],
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    }
    if (to.hash) {
      return false;
    }
    return { top: 0 };
  },
});

export default router;
