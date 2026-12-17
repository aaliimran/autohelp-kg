import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { searchPlaces, toPlace, type PhotonFeature } from './geocoding';

const near = { lat: 42.87607, lng: 74.60368 };

const feature = (properties: PhotonFeature['properties'], lng = 74.6145, lat = 42.8762): PhotonFeature =>
  ({ geometry: { coordinates: [lng, lat] }, properties });

const reply = (features: unknown[]) => ({ ok: true, json: async () => ({ features }) }) as Response;

const fetchMock = vi.fn();
beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('toPlace', () => {
  it('builds a place from a named result, with the street as its address', () => {
    const place = toPlace(feature({ name: 'ЦУМ «Айчүрөк»', street: 'проспект Чуй', housenumber: '155', district: 'Чыгыш-5 кичи району', city: 'Bishkek', osm_type: 'W', osm_id: 36782029 }));
    expect(place).toEqual({ id: 'osm:W36782029', name: 'ЦУМ «Айчүрөк»', address: 'проспект Чуй 155, Чыгыш-5 кичи району', lat: 42.8762, lng: 74.6145 });
  });

  it('uses the street and house number as the name when the result has no name', () => {
    const place = toPlace(feature({ street: 'улица Ибраимова', housenumber: '115', district: 'Чыгыш-5 кичи району', osm_type: 'N', osm_id: 1 }));
    expect(place).toMatchObject({ name: 'улица Ибраимова 115', address: 'Чыгыш-5 кичи району' });
  });

  it('falls back to the city when there is no district', () => {
    expect(toPlace(feature({ name: 'Парк', city: 'Бишкек', osm_type: 'W', osm_id: 5 }))?.address).toBe('Бишкек');
  });

  it('skips results with nothing to show', () => {
    expect(toPlace(feature({ osm_type: 'N', osm_id: 2 }))).toBeUndefined();
  });

  it('skips results without a valid position', () => {
    expect(toPlace(feature({ name: 'Кафе' }, Number.NaN, 42.8))).toBeUndefined();
  });
});

describe('searchPlaces', () => {
  it('asks our own endpoint, not the third party directly', async () => {
    fetchMock.mockResolvedValue(reply([]));
    await searchPlaces('Чуй 155', near);
    const url = String(fetchMock.mock.calls[0][0]);
    expect(url.startsWith('/api/geocode?')).toBe(true);
    expect(url).not.toContain('photon.komoot.io');
  });

  it('asks for results near the user and inside Bishkek', async () => {
    fetchMock.mockResolvedValue(reply([]));
    await searchPlaces('Чуй 155', near);
    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain(`q=${encodeURIComponent('Чуй 155')}`);
    expect(url).toContain('bbox=74.45,42.78,74.75,42.97');
  });

  it('blurs the position used to rank results to about 1 km', async () => {
    fetchMock.mockResolvedValue(reply([]));
    await searchPlaces('кафе', near);
    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain('lat=42.88');
    expect(url).toContain('lon=74.60');
    expect(url).not.toContain('42.87607');
    expect(url).not.toContain('74.60368');
  });

  it('does not call the service for very short text', async () => {
    expect(await searchPlaces('', near)).toEqual([]);
    expect(await searchPlaces(' а ', near)).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('drops places outside Bishkek, even if the service returns them', async () => {
    fetchMock.mockResolvedValue(reply([
      feature({ name: 'Кафе в Бишкеке', osm_type: 'N', osm_id: 1 }),
      feature({ name: 'Кафе в Оше', osm_type: 'N', osm_id: 2 }, 72.8, 40.5),
    ]));
    expect((await searchPlaces('кафе', near)).map((p) => p.name)).toEqual(['Кафе в Бишкеке']);
  });

  it('removes duplicates and caps the list', async () => {
    const same = feature({ name: 'Магазин', street: 'улица Тестовая', osm_type: 'N', osm_id: 1 });
    const many = Array.from({ length: 9 }, (_, i) => feature({ name: `Место ${i}`, osm_type: 'N', osm_id: 100 + i }));
    fetchMock.mockResolvedValue(reply([same, same, ...many]));
    const places = await searchPlaces('место', near);
    expect(places).toHaveLength(6);
    expect(places.filter((p) => p.name === 'Магазин')).toHaveLength(1);
  });

  it('returns an empty list when the service errors, is offline or answers nonsense', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false } as Response);
    expect(await searchPlaces('кафе', near)).toEqual([]);
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await searchPlaces('кафе', near)).toEqual([]);
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({}) } as Response);
    expect(await searchPlaces('кафе', near)).toEqual([]);
  });

  it('gives up after the timeout', async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    const result = searchPlaces('кафе', near);
    await vi.advanceTimersByTimeAsync(4000);
    expect(await result).toEqual([]);
    vi.useRealTimers();
  });
});
