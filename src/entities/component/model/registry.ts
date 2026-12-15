/**
 * @fileoverview Реестр компонентов.
 *
 * Модули каталога подключаются автоматически: чтобы добавить компонент,
 * достаточно положить новый файл в `lib/catalog`. Каждый модуль обязан
 * экспортировать ComponentDefinition по умолчанию.
 */

import type { ComponentDefinition } from './types';

type ComponentModule = { default: ComponentDefinition };

const modules = import.meta.glob<ComponentModule>('../lib/catalog/*.ts', {
  eager: true,
});

const components = new Map<string, ComponentDefinition>();
for (const module of Object.values(modules)) {
  const definition = module.default;
  if (components.has(definition.id)) {
    throw new Error(`Повторяющийся идентификатор компонента: ${definition.id}`);
  }
  components.set(definition.id, definition);
}

const sortedComponents = [...components.values()].sort((first, second) =>
  first.name.localeCompare(second.name, 'ru'),
);

export function listComponents(): readonly ComponentDefinition[] {
  return sortedComponents;
}

export function getComponent(id: string): ComponentDefinition | undefined {
  return components.get(id);
}

export function getAllComponentIds(): string[] {
  return [...components.keys()];
}
