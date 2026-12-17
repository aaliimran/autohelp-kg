import type { LatLng } from './types';

// The public OSRM demo server: fine for a prototype, not for production load.
// Production should use its own OSRM/Valhalla instance or the 2GIS routing API.
const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving';
const TIMEOUT_MS = 4000;

const cache = new Map<string, LatLng[]>();
export const clearRouteCache = () => cache.clear();

interface OsrmResponse { code?: string; routes?: { geometry: { coordinates: [number, number][] } }[] }

/**
 * A driving route between two points, following real roads.
 * If the service is slow, blocked or offline this resolves with a straight line instead, never rejects.
 */
export async function fetchRoute(from: LatLng, to: LatLng): Promise<LatLng[]> {
  const key = `${from.lat},${from.lng}>${to.lat},${to.lng}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const straight = [from, to];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${OSRM_URL}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`, { signal: controller.signal });
    if (!response.ok) return straight;
    const data = (await response.json()) as OsrmResponse;
    const coordinates = data.code === 'Ok' ? data.routes?.[0]?.geometry.coordinates : undefined;
    if (!coordinates || coordinates.length < 2) return straight;
    const path = coordinates.map(([lng, lat]) => ({ lat, lng }));
    cache.set(key, path);
    return path;
  } catch {
    return straight;
  } finally {
    clearTimeout(timer);
  }
}
