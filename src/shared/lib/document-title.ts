/**
 * @fileoverview Формирование заголовка вкладки браузера.
 */

export const APP_TITLE = 'PCB Pen Plotter';

export function formatDocumentTitle(schematicName?: string | null): string {
  const name = schematicName?.trim();
  return name ? `${name} — ${APP_TITLE}` : APP_TITLE;
}
