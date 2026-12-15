import { describe, expect, it } from 'vitest';

import { getStorageRoot, isOpfsSupported, OpfsUnsupportedError } from './opfs';

describe('OPFS support', () => {
  it('сообщает об отсутствии поддержки в среде без navigator.storage', async () => {
    expect(isOpfsSupported()).toBe(false);
    await expect(getStorageRoot()).rejects.toBeInstanceOf(OpfsUnsupportedError);
  });
});
