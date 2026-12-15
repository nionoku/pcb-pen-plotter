import { describe, expect, it } from 'vitest';

import {
  boardSizeFromCells,
  getBoardCellDimensions,
  rescaleBoardToGrid,
} from './board-dimensions';
import { createDefaultSchematicSettings } from './defaults';

describe('board dimensions', () => {
  it('переводит размеры макета в количество ячеек', () => {
    expect(
      getBoardCellDimensions({ widthMm: 60, heightMm: 40, gridMm: 2.5 }),
    ).toEqual({ widthCells: 24, heightCells: 16 });
  });

  it('вычисляет размеры макета из количества ячеек', () => {
    expect(boardSizeFromCells(24, 16, 2.5)).toEqual({
      widthMm: 60,
      heightMm: 40,
    });
  });

  it('по умолчанию создаёт макет 50 на 40 ячеек', () => {
    expect(getBoardCellDimensions(createDefaultSchematicSettings())).toEqual({
      widthCells: 50,
      heightCells: 40,
    });
  });

  it('сохраняет количество ячеек при смене шага сетки', () => {
    expect(
      rescaleBoardToGrid({ widthMm: 60, heightMm: 40, gridMm: 2 }, 2.5),
    ).toEqual({ widthMm: 75, heightMm: 50, gridMm: 2.5 });
  });
});
