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

/**
 * Вывод (контактная площадка) компонента в локальных координатах.
 * Первый вывод в массиве используется как точка привязки при размещении.
 */
export interface ComponentPin {
  /** Постоянный идентификатор вывода, например «1». */
  id: string;
  /** Координаты центра площадки в мм относительно левого верхнего угла. */
  x: number;
  y: number;
  /** Внешний диаметр контактной площадки в мм. */
  padDiameterMm: number;
  /** Диаметр отверстия в мм; 0 — сплошная площадка без отверстия. */
  holeDiameterMm: number;
}

export interface ComponentDefinition {
  /** Уникальный kebab-case идентификатор, совпадает с именем файла. */
  id: string;
  name: string;
  category: ComponentCategory;
  description: string;
  sizeMm: ComponentSize;
  /**
   * Внутренний SVG группы в мм, начало координат — левый верхний угол.
   * В JSON-файле подписи могут храниться как `<text>`; при загрузке реестр
   * заменяет их однолинейными путями Hershey.
   */
  svg: string;
  /**
   * Все подключаемые выводы компонента. По ним строятся цели привязки
   * трасс и обрезка линий вокруг отверстий площадок.
   */
  pins: ComponentPin[];
  source: ComponentSource;
  tags?: string[];
}
