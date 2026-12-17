// Vercel Function: a thin proxy to the Photon geocoder (https://photon.komoot.io).
//
// Photon answers 403 to browser requests coming from *.vercel.app, so the browser asks this endpoint
// instead and the request to Photon is made from the server. As a side effect the visitor's own IP
// address never reaches Photon. On other hosts, `vite.config.ts` proxies the same path in dev and preview.

const PHOTON_URL = 'https://photon.komoot.io/api/';
const USER_AGENT = 'autohelp-kg/1.0 (+https://github.com/aaliimran/autohelp-kg)';
const MAX_QUERY_LENGTH = 100;
const MAX_RESULTS = 10;
const TIMEOUT_MS = 5000;
const CACHE = 'public, s-maxage=3600, stale-while-revalidate=86400';

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' };
const fail = (status: number) => new Response(JSON.stringify({ features: [] }), { status, headers: { ...JSON_HEADERS, 'cache-control': 'no-store' } });

const toNumber = (value: string | null) => {
  const n = Number(value);
  return value !== null && value.trim() !== '' && Number.isFinite(n) ? n : undefined;
};

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const query = (params.get('q') ?? '').trim();
  if (query.length < 2 || query.length > MAX_QUERY_LENGTH) return fail(400);

  // Only these parameters are forwarded, each checked; the host is fixed. Anything else in the request is ignored.
  const upstream = new URL(PHOTON_URL);
  upstream.searchParams.set('q', query);
  upstream.searchParams.set('limit', String(Math.min(MAX_RESULTS, Math.max(1, toNumber(params.get('limit')) ?? 6))));
  const lat = toNumber(params.get('lat'));
  const lon = toNumber(params.get('lon'));
  if (lat !== undefined && lon !== undefined) {
    upstream.searchParams.set('lat', String(lat));
    upstream.searchParams.set('lon', String(lon));
  }
  const bbox = params.get('bbox')?.split(',').map(Number);
  if (bbox?.length === 4 && bbox.every(Number.isFinite)) upstream.searchParams.set('bbox', bbox.join(','));

  try {
    const response = await fetch(upstream, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return fail(502);
    return new Response(await response.text(), { status: 200, headers: { ...JSON_HEADERS, 'cache-control': CACHE } });
  } catch {
    return fail(502);
  }
}
