/**
 * @fileoverview Реестр компонентов.
 *
 * JSON-файлы библиотеки в корневой папке `lib-components` подключаются
 * автоматически: чтобы добавить компонент, достаточно положить новый файл
 * в эту папку. Идентификатор компонента должен совпадать с именем файла.
 */

import type { ComponentDefinition } from './types';
import { parseComponentDefinition } from './schema';

type ComponentModule = { default: unknown };

const modules = import.meta.glob<ComponentModule>('/lib-components/*.json', {
  eager: true,
});

const components = new Map<string, ComponentDefinition>();
for (const [path, module] of Object.entries(modules)) {
  const definition = parseComponentDefinition(module.default, path);
  const fileName =
    path
      .split('/')
      .pop()
      ?.replace(/\.json$/, '') ?? '';
  if (fileName && definition.id !== fileName) {
    throw new Error(
      `${path}: идентификатор «${definition.id}» не совпадает с именем файла «${fileName}».`,
    );
  }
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
