import { expect, it, vi } from 'vitest';

import { createSettingsStore } from '../services/settings-store.service.ts';

it('saves a change together with the other settings', async () => {
  const save = vi.fn(() => Promise.resolve());
  const store = await createSettingsStore({
    load: () => Promise.resolve({ dataFolder: 'Health' }),
    save,
  });

  await store.update({ units: 'imperial' });

  const expected = {
    dataFolder: 'Health',
    units: 'imperial',
    syncIntervalHours: 6,
    howFarBack: '90',
    isStarted: false,
    garminKeyName: '',
    metrics: {},
    dashboards: null,
  };
  expect(store.current()).toEqual(expected);
  expect(save).toHaveBeenCalledExactlyOnceWith(expected);
});
