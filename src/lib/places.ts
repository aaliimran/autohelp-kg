import { PLACES } from './data';
import { distanceKm } from './geo';
import type { LatLng, Place } from './types';

const SAME_SPOT_KM = 0.15;

/** Two points closer than this are the same place for the user (a shop and the building it is in). */
export const isSameSpot = (a: LatLng, b: LatLng) => distanceKm(a, b) < SAME_SPOT_KM;

/** The known landmarks whose name or address contains the text. An empty text matches all of them. */
export function searchLandmarks(query: string): Place[] {
  const needle = query.trim().toLowerCase();
  return PLACES.filter((p) => `${p.name} ${p.address}`.toLowerCase().includes(needle));
}

/** Landmarks first (they are instant), then found addresses, minus the ones a landmark already covers. */
export function mergePlaces(landmarks: Place[], found: Place[]): Place[] {
  return [
    ...landmarks,
    ...found.filter((f) => !landmarks.some((l) => l.name.toLowerCase() === f.name.toLowerCase() || isSameSpot(l, f))),
  ];
}
