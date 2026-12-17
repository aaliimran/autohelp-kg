import { BISHKEK_BOUNDS, isInBishkek } from './geo';
import type { LatLng, Place } from './types';

// Search over OpenStreetMap data (Photon), built for search-as-you-type. The browser asks our own
// /api/geocode, which forwards to Photon: Photon blocks browser requests from *.vercel.app (see api/geocode.ts).
// Fine for a prototype; for production use your own Photon instance or the 2GIS API.
const GEOCODE_URL = '/api/geocode';
const TIMEOUT_MS = 4000;
const MIN_QUERY_LENGTH = 2;
const MAX_RESULTS = 6;

export interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: { name?: string; street?: string; housenumber?: string; district?: string; city?: string; osm_type?: string; osm_id?: number };
}

/** Turns a search result into a place, or `undefined` when it has no usable name or position. */
export function toPlace(feature: PhotonFeature): Place | undefined {
  const [lng, lat] = feature.geometry.coordinates;
  const p = feature.properties;
  const street = [p.street, p.housenumber].filter(Boolean).join(' ');
  const name = p.name || street;
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  const address = [name === street ? undefined : street, p.district ?? p.city].filter(Boolean).join(', ');
  return { id: `osm:${p.osm_type ?? ''}${p.osm_id ?? `${lat},${lng}`}`, name, address, lat, lng };
}

/**
 * Looks up places by text, nearest to `near` first and only inside Bishkek.
 * Never rejects: if the service is slow, blocked or offline the result is an empty list.
 */
export async function searchPlaces(query: string, near: LatLng): Promise<Place[]> {
  const text = query.trim();
  if (text.length < MIN_QUERY_LENGTH) return [];

  const { west, south, east, north } = BISHKEK_BOUNDS;
  // The bias point is rounded to 2 decimals (about 1 km): enough to rank nearby places first, too coarse to
  // reveal an exact position, and identical requests can be cached.
  const [lat, lon] = [near.lat, near.lng].map((n) => n.toFixed(2));
  const url = `${GEOCODE_URL}?q=${encodeURIComponent(text)}&limit=10&lat=${lat}&lon=${lon}&bbox=${west},${south},${east},${north}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return [];
    const data = (await response.json()) as { features?: PhotonFeature[] };
    const seen = new Set<string>();
    const places: Place[] = [];
    for (const feature of data.features ?? []) {
      const place = toPlace(feature);
      if (!place || !isInBishkek(place)) continue;
      const key = `${place.name}|${place.address}`.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      places.push(place);
    }
    return places.slice(0, MAX_RESULTS);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
