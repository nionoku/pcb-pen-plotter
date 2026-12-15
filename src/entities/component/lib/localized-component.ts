/**
 * @fileoverview Локализованные подписи библиотечных компонентов.
 */

import type {
  ComponentCategory,
  ComponentDefinition,
} from '@/entities/component/model/types';
import { hasTranslation, translate } from '@/shared/lib/i18n';

export function localizedComponentName(component: ComponentDefinition): string {
  const key = `componentLibrary.items.${component.id}.name`;
  return hasTranslation(key) ? translate(key) : component.name;
}

export function localizedComponentDescription(
  component: ComponentDefinition,
): string {
  const key = `componentLibrary.items.${component.id}.description`;
  return hasTranslation(key) ? translate(key) : component.description;
}

export function componentCategoryLabel(category: ComponentCategory): string {
  return translate(`componentLibrary.categories.${category}`);
}
