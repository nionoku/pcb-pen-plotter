/**
 * @fileoverview Набор линейных SVG-иконок приложения.
 */

export type IconName =
  | 'arrow-left'
  | 'arrow-right'
  | 'plus'
  | 'close'
  | 'search'
  | 'download'
  | 'copy'
  | 'trash'
  | 'edit'
  | 'duplicate'
  | 'select'
  | 'trace'
  | 'align'
  | 'pin'
  | 'dot'
  | 'text'
  | 'jumper'
  | 'component'
  | 'undo'
  | 'redo'
  | 'zoom-in'
  | 'zoom-out'
  | 'fit'
  | 'rotate'
  | 'reset'
  | 'check'
  | 'alert'
  | 'more'
  | 'install'
  | 'chevron-down'
  | 'drag'
  | 'center';

/**
 * Заполненные круглые точки для иконок, которым нужен такой вид.
 * Например, «…» в notes-app нарисована тремя залитыми кружками.
 */
export const ICON_DOTS: Partial<Record<IconName, readonly number[]>> = {
  more: [5, 12, 19],
};

export const ICON_PATHS: Record<IconName, string[]> = {
  'arrow-left': ['M19 12H5', 'M12 19l-7-7 7-7'],
  'arrow-right': ['M5 12h14', 'M12 5l7 7-7 7'],
  plus: ['M12 5v14', 'M5 12h14'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z', 'M20 20l-3.5-3.5'],
  download: ['M12 3v12', 'M7 10l5 5 5-5', 'M5 21h14'],
  copy: [
    'M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1Z',
    'M5 15V5a1 1 0 0 1 1-1h10',
  ],
  trash: ['M4 7h16', 'M10 11v6', 'M14 11v6', 'M6 7l1 13h10l1-13', 'M9 7V4h6v3'],
  edit: ['M4 20h4L19 9l-4-4L4 16v4Z', 'M13 5l4 4'],
  duplicate: ['M8 8h11a1 1 0 0 1 1 1v11H8V8Z', 'M4 16V5a1 1 0 0 1 1-1h11'],
  select: ['M5 3l14 8-6 2-2 6L5 3Z'],
  trace: ['M4 18h6v-6h10', 'M4 18v-8'],
  align: ['M4 18h8V6h8'],
  pin: [
    'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z',
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  ],
  dot: ['M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z', 'M12 12h.01'],
  text: ['M4 7V4h16v3', 'M12 4v16', 'M9 20h6'],
  jumper: ['M3 17h18', 'M3 17v2', 'M21 17v2'],
  component: [
    'M7 7h10v10H7z',
    'M4 10h3',
    'M4 14h3',
    'M17 10h3',
    'M17 14h3',
    'M10 4v3',
    'M14 4v3',
    'M10 17v3',
    'M14 17v3',
  ],
  undo: ['M9 14L4 9l5-5', 'M4 9h10a6 6 0 0 1 0 12h-3'],
  redo: ['M15 14l5-5-5-5', 'M20 9H10a6 6 0 0 0 0 12h3'],
  'zoom-in': [
    'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z',
    'M20 20l-3.5-3.5',
    'M8 11h6',
    'M11 8v6',
  ],
  'zoom-out': [
    'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z',
    'M20 20l-3.5-3.5',
    'M8 11h6',
  ],
  fit: ['M4 9V4h5', 'M20 9V4h-5', 'M4 15v5h5', 'M20 15v5h-5'],
  rotate: ['M20 12a8 8 0 1 1-2.3-5.7', 'M20 4v5h-5'],
  reset: ['M4 12a8 8 0 1 0 2.3-5.7', 'M4 4v5h5'],
  check: ['M5 12l4 4L19 6'],
  alert: ['M12 4l9 16H3L12 4Z', 'M12 10v4', 'M12 17h.01'],
  more: [],
  'chevron-down': ['M6 9l6 6 6-6'],
  center: [
    'M12 3v3',
    'M12 18v3',
    'M3 12h3',
    'M18 12h3',
    'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',
  ],
  drag: [
    'M9 6h.01',
    'M9 12h.01',
    'M9 18h.01',
    'M15 6h.01',
    'M15 12h.01',
    'M15 18h.01',
  ],
  install: [
    'M7 2.5h10a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2Z',
    'M12 7v7',
    'M8.5 11.5 12 15l3.5-3.5',
  ],
};
