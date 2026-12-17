import type { LatLng } from './types';

// The public OSRM demo server: fine for a prototype, not for production load.
// Production should use its own OSRM/Valhalla instance or the 2GIS routing API.
const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving';
const TIMEOUT_MS = 4000;

const cache = new Map<string, LatLng[]>();
export const clearRouteCache = () => cache.clear();

// The routing server is a third party, and the pickup point can be the user's real position.
// Coordinates are rounded to 3 decimals (about 110 m) before they leave the browser: roads are matched
// all the same, but an exact address is never sent.
const blur = (p: LatLng): LatLng => ({ lat: Math.round(p.lat * 1000) / 1000, lng: Math.round(p.lng * 1000) / 1000 });

/** Makes the line start and end exactly at the real points, whatever precision was used to ask for it. */
const withEnds = (path: LatLng[], from: LatLng, to: LatLng): LatLng[] => [from, ...path.slice(1, -1), to];

interface OsrmResponse { code?: string; routes?: { geometry: { coordinates: [number, number][] } }[] }

/**
 * A driving route between two points, following real roads.
 * If the service is slow, blocked or offline this resolves with a straight line instead, never rejects.
 */
export async function fetchRoute(from: LatLng, to: LatLng): Promise<LatLng[]> {
  const [a, b] = [blur(from), blur(to)];
  const key = `${a.lat},${a.lng}>${b.lat},${b.lng}`;
  const hit = cache.get(key);
  if (hit) return withEnds(hit, from, to);

  const straight = [from, to];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${OSRM_URL}/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`, { signal: controller.signal });
    if (!response.ok) return straight;
    const data = (await response.json()) as OsrmResponse;
    const coordinates = data.code === 'Ok' ? data.routes?.[0]?.geometry.coordinates : undefined;
    if (!coordinates || coordinates.length < 2) return straight;
    const path = coordinates.map(([lng, lat]) => ({ lat, lng }));
    cache.set(key, path);
    return withEnds(path, from, to);
  } catch {
    return straight;
  } finally {
    clearTimeout(timer);
  }
}
