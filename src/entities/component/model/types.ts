/**
 * @fileoverview Модель библиотечного компонента.
 */

export type ComponentCategory =
  'passive' | 'ic' | 'module' | 'connector' | 'other';

export const COMPONENT_CATEGORY_LABELS: Record<ComponentCategory, string> = {
  passive: 'Пассивные',
  ic: 'Микросхемы',
  module: 'Модули',
  connector: 'Разъёмы',
  other: 'Прочее',
};

export interface ComponentSource {
  title: string;
  url: string;
}

export interface ComponentSize {
  widthMm: number;
  heightMm: number;
}

export interface ComponentDefinition {
  /** Уникальный kebab-case идентификатор, совпадает с именем файла. */
  id: string;
  name: string;
  category: ComponentCategory;
  description: string;
  sizeMm: ComponentSize;
  /** Внутренний SVG группы в мм, начало координат — левый верхний угол. */
  svg: string;
  source: ComponentSource;
  tags?: string[];
}
