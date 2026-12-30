import { describe, expect, it, vi } from 'vitest';

import { fieldNames, garminFieldReport } from '../scripts/garmin-fields.mjs';

describe('fieldNames', () => {
  it('lists names and types without values', () => {
    const response = { score: 81, note: 'private', nested: { on: true, gone: null }, none: [] };

    expect(fieldNames(response)).toEqual([
      'nested.gone: null',
      'nested.on: boolean',
      'none[]: empty',
      'note: string',
      'score: number',
    ]);
  });

  it('joins the fields of all items in a list', () => {
    expect(fieldNames([{ a: 1 }, { a: 2, b: 'x' }])).toEqual(['[].a: number', '[].b: string']);
  });

  it('hides keys that are data themselves', () => {
    expect(fieldNames({ '2026-12-29': 1, '8841': 2, id123456: 3 })).toEqual(['<key>: number']);
  });
});

describe('garminFieldReport', () => {
  const now = new Date(2026, 11, 30, 9);
  const pause = () => Promise.resolve();

  it('never contains the key, the token or a value', async () => {
    const send = vi.fn((_url: string, options: { method?: string }) =>
      Promise.resolve(
        new Response(options.method === 'POST' ? 'secret-token' : '{"restingHeartRate":4711}'),
      ),
    );

    const report = await garminFieldReport({ key: 'secret-key', now, send, pause });

    expect(report).toContain('## Heart rate, one day\n\n- `restingHeartRate: number`');
    expect(report).not.toMatch(/secret|4711/);
    expect(
      send.mock.calls.every(([url]) => url.startsWith('https://personal.connectapi.garmin.com/')),
    ).toBe(true);
    expect(send.mock.calls.some(([url]) => url.endsWith('dailySleep?date=2026-12-29'))).toBe(true);
  });

  it('reports a failed request and carries on', async () => {
    const send = (url: string) =>
      Promise.resolve(
        url.includes('hrv') ? new Response('private', { status: 404 }) : new Response('{}'),
      );

    const report = await garminFieldReport({ key: 'k', now, send, pause });

    expect(report).toContain('## HRV, one day\n\n- `HTTP 404`');
    expect(report).toContain('## Activities');
    expect(report).not.toContain('private');
  });

  it('stops when Garmin refuses the key', async () => {
    const send = () => Promise.resolve(new Response('', { status: 401 }));

    await expect(garminFieldReport({ key: 'k', now, send, pause })).rejects.toThrow('HTTP 401');
  });
});
