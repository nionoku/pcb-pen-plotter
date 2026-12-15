import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  applyPwaUpdate,
  setUpdateServiceWorker,
  updateAvailable,
  updating,
} from './pwa-update-state';

describe('applyPwaUpdate', () => {
  afterEach(() => {
    updateAvailable.value = false;
    updating.value = false;
  });

  it('применяет обновление и перезагружает страницу', async () => {
    let finish!: () => void;
    const update = vi.fn(
      () =>
        new Promise<void>(resolve => {
          finish = resolve;
        }),
    );
    setUpdateServiceWorker(update);
    updateAvailable.value = true;

    const first = applyPwaUpdate();
    const second = applyPwaUpdate();

    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(true);
    expect(updating.value).toBe(true);
    expect(updateAvailable.value).toBe(false);

    finish();
    await Promise.all([first, second]);
    expect(updating.value).toBe(false);
  });

  it('возвращает предложение обновления при ошибке', async () => {
    const update = vi.fn().mockRejectedValue(new Error('update failed'));
    setUpdateServiceWorker(update);
    updateAvailable.value = true;

    await applyPwaUpdate();

    expect(update).toHaveBeenCalledWith(true);
    expect(updateAvailable.value).toBe(true);
    expect(updating.value).toBe(false);
  });
});
