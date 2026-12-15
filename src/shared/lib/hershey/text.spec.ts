import { describe, expect, it } from 'vitest';

import { createHersheyTextPath, layoutHersheyText } from './text';

describe('Hershey text', () => {
  it('рисует кириллицу и латиницу', () => {
    const cyrillic = createHersheyTextPath('ПЛАТА', 2, 'middle');
    const latin = createHersheyTextPath('DIP-4', 2, 'middle');
    expect(cyrillic.d.length).toBeGreaterThan(20);
    expect(latin.d.length).toBeGreaterThan(20);
    expect(cyrillic.heightMm).toBe(2);
    expect(latin.widthMm).toBeGreaterThan(0);
  });

  it('поддерживает Ё и ё, они отличаются от Е/е', () => {
    expect(createHersheyTextPath('Ё', 2).d).not.toBe(
      createHersheyTextPath('Е', 2).d,
    );
    expect(createHersheyTextPath('ё', 2).d).not.toBe(
      createHersheyTextPath('е', 2).d,
    );
    expect(createHersheyTextPath('Ё', 2).d.length).toBeGreaterThan(0);
  });

  it('неизвестный символ заменяется на ?', () => {
    const fallback = createHersheyTextPath('?', 2).d;
    expect(createHersheyTextPath('☃', 2).d).toBe(fallback);
  });

  it('пробел увеличивает ширину строки', () => {
    const withoutSpace = layoutHersheyText('AA');
    const withSpace = layoutHersheyText('A A');
    expect(withSpace.advanceWidth).toBeGreaterThan(withoutSpace.advanceWidth);
  });
});
