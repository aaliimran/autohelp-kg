import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../../api/geocode';

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response('{"features":[{"id":1}]}', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => { vi.unstubAllGlobals(); });

const call = (query: string) => GET(new Request(`https://example.test/api/geocode?${query}`));
const upstreamUrl = () => new URL(String(fetchMock.mock.calls[0][0]));

describe('/api/geocode', () => {
  it('forwards the search to Photon from the server and returns its answer', async () => {
    const response = await call('q=%D0%A7%D1%83%D0%B9%20155&limit=10&lat=42.88&lon=74.60&bbox=74.45,42.78,74.75,42.97');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ features: [{ id: 1 }] });

    const url = upstreamUrl();
    expect(url.origin).toBe('https://photon.komoot.io');
    expect(url.pathname).toBe('/api/');
    expect(url.searchParams.get('q')).toBe('Чуй 155');
    expect(url.searchParams.get('limit')).toBe('10');
    expect(url.searchParams.get('lat')).toBe('42.88');
    expect(url.searchParams.get('lon')).toBe('74.6');
    expect(url.searchParams.get('bbox')).toBe('74.45,42.78,74.75,42.97');
  });

  it('identifies itself with a User-Agent and sends no browser headers', async () => {
    await call('q=cafe');
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    const headers = new Headers(init.headers);
    expect(headers.get('user-agent')).toMatch(/^autohelp-kg\//);
    expect(headers.get('origin')).toBeNull();
    expect(headers.get('referer')).toBeNull();
  });

  it('lets the result be cached at the edge', async () => {
    const response = await call('q=cafe');
    expect(response.headers.get('cache-control')).toContain('s-maxage=');
  });

  it('refuses a query that is too short or too long, without calling Photon', async () => {
    expect((await call('q=a')).status).toBe(400);
    expect((await call('')).status).toBe(400);
    expect((await call(`q=${'x'.repeat(101)}`)).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('caps the number of results', async () => {
    await call('q=cafe&limit=500');
    expect(upstreamUrl().searchParams.get('limit')).toBe('10');
  });

  it('ignores parameters it does not know, so it cannot be pointed somewhere else', async () => {
    await call('q=cafe&url=https://evil.test&host=evil.test&format=xml');
    const url = upstreamUrl();
    expect(url.origin).toBe('https://photon.komoot.io');
    expect([...url.searchParams.keys()].sort()).toEqual(['limit', 'q']);
  });

  it('drops coordinates and bounds that are not numbers', async () => {
    await call('q=cafe&lat=abc&lon=1&bbox=1,2,x,4');
    const url = upstreamUrl();
    expect(url.searchParams.has('lat')).toBe(false);
    expect(url.searchParams.has('lon')).toBe(false);
    expect(url.searchParams.has('bbox')).toBe(false);
  });

  it('answers 502 with an empty list when Photon fails, and never caches that', async () => {
    fetchMock.mockResolvedValue(new Response('Forbidden', { status: 403 }));
    const refused = await call('q=cafe');
    expect(refused.status).toBe(502);
    expect(await refused.json()).toEqual({ features: [] });
    expect(refused.headers.get('cache-control')).toBe('no-store');

    fetchMock.mockRejectedValue(new TypeError('network down'));
    expect((await call('q=cafe')).status).toBe(502);
  });
});
