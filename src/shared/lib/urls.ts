/**
 * @fileoverview Маршруты приложения.
 */

import type { RouteLocationRaw } from 'vue-router';

export function schematicsListRoute(): RouteLocationRaw {
  return { name: 'schematics-list' };
}

export function schematicEditorRoute(id: string): RouteLocationRaw {
  return { name: 'schematic-editor', params: { id } };
}

export function schematicGcodeRoute(id: string): RouteLocationRaw {
  return { name: 'schematic-gcode', params: { id } };
}
