/**
 * @fileoverview Пересчёт размеров макета между миллиметрами и ячейками сетки.
 */

import type { SchematicSettings } from './types';

export const CELL_COUNT_PRECISION = 3;

export interface BoardCellDimensions {
  widthCells: number;
  heightCells: number;
}

export function getBoardCellDimensions(
  settings: Pick<SchematicSettings, 'widthMm' | 'heightMm' | 'gridMm'>,
): BoardCellDimensions {
  const grid = settings.gridMm > 0 ? settings.gridMm : 1;
  return {
    widthCells: settings.widthMm / grid,
    heightCells: settings.heightMm / grid,
  };
}

export function boardSizeFromCells(
  widthCells: number,
  heightCells: number,
  gridMm: number,
): Pick<SchematicSettings, 'widthMm' | 'heightMm'> {
  return {
    widthMm: widthCells * gridMm,
    heightMm: heightCells * gridMm,
  };
}

export function rescaleBoardToGrid(
  settings: Pick<SchematicSettings, 'widthMm' | 'heightMm' | 'gridMm'>,
  gridMm: number,
): Pick<SchematicSettings, 'widthMm' | 'heightMm' | 'gridMm'> {
  const cells = getBoardCellDimensions(settings);
  return {
    gridMm,
    ...boardSizeFromCells(cells.widthCells, cells.heightCells, gridMm),
  };
}
