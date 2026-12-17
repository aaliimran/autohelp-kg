import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearRouteCache, fetchRoute } from './routing';

const from = { lat: 42.87607, lng: 74.60368 };
const to = { lat: 42.87515, lng: 74.56982 };
const okResponse = (coordinates: [number, number][]) =>
  ({ ok: true, json: async () => ({ code: 'Ok', routes: [{ geometry: { coordinates } }] }) }) as Response;

const fetchMock = vi.fn();
beforeEach(() => { clearRouteCache(); fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('fetchRoute', () => {
  it('asks OSRM in lng,lat order and converts the geometry to lat/lng', async () => {
    fetchMock.mockResolvedValue(okResponse([[74.60368, 42.87607], [74.59, 42.876], [74.56982, 42.87515]]));
    const path = await fetchRoute(from, to);
    expect(path).toEqual([{ lat: 42.87607, lng: 74.60368 }, { lat: 42.876, lng: 74.59 }, { lat: 42.87515, lng: 74.56982 }]);
    expect(fetchMock.mock.calls[0][0]).toContain('/74.60368,42.87607;74.56982,42.87515?');
  });

  it('remembers a route instead of asking again', async () => {
    fetchMock.mockResolvedValue(okResponse([[74.6, 42.8], [74.5, 42.9]]));
    await fetchRoute(from, to);
    await fetchRoute(from, to);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falls back to a straight line when the service answers with an error', async () => {
    fetchMock.mockResolvedValue({ ok: false } as Response);
    expect(await fetchRoute(from, to)).toEqual([from, to]);
  });

  it('falls back when the network fails', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await fetchRoute(from, to)).toEqual([from, to]);
  });

  it('falls back when no route was found', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ code: 'NoRoute' }) } as Response);
    expect(await fetchRoute(from, to)).toEqual([from, to]);
  });

  it('does not cache a failure, so a later call can succeed', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    await fetchRoute(from, to);
    fetchMock.mockResolvedValueOnce(okResponse([[74.6, 42.8], [74.5, 42.9]]));
    expect(await fetchRoute(from, to)).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('gives up after the timeout', async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    const result = fetchRoute(from, to);
    await vi.advanceTimersByTimeAsync(4000);
    expect(await result).toEqual([from, to]);
    vi.useRealTimers();
  });
});
