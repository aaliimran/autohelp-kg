import type { LatLng } from './types';

const KM_PER_DEGREE = 111.32;

/** Distance in km. Flat-earth approximation, accurate to well under 1% at city scale. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dx = (b.lng - a.lng) * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  const dy = b.lat - a.lat;
  return Math.hypot(dx, dy) * KM_PER_DEGREE;
}

/**
 * The point `progress` (0..1) of the way along a path, measured by length,
 * and the part of the path that is still ahead (starting at that point).
 */
export function along(path: LatLng[], progress: number): { at: LatLng; rest: LatLng[] } {
  const clamped = Math.min(1, Math.max(0, progress));
  const lengths = path.slice(1).map((point, i) => distanceKm(path[i], point));
  let left = lengths.reduce((sum, length) => sum + length, 0) * clamped;
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] && lengths[i] > 0) {
      const share = left / lengths[i];
      const at = {
        lat: path[i].lat + (path[i + 1].lat - path[i].lat) * share,
        lng: path[i].lng + (path[i + 1].lng - path[i].lng) * share,
      };
      // At the very end of a segment `at` already is the next point, so do not list it twice.
      const ahead = path.slice(i + 1);
      return { at, rest: [at, ...(share >= 1 ? ahead.slice(1) : ahead)] };
    }
    left -= lengths[i];
  }
  const at = path[path.length - 1];
  return { at, rest: [at] };
}

/** Rough bounds of the area the service covers. */
export const BISHKEK_BOUNDS = { west: 74.45, south: 42.78, east: 74.75, north: 42.97 };

export const isInBishkek = (p: LatLng) =>
  p.lng >= BISHKEK_BOUNDS.west && p.lng <= BISHKEK_BOUNDS.east && p.lat >= BISHKEK_BOUNDS.south && p.lat <= BISHKEK_BOUNDS.north;

const ROAD_FACTOR = 1.3; // roads are longer than the straight line between two points
const MINUTES_PER_KM = 3.6; // city traffic plus the time it takes to get ready
const MIN_ETA = 3;

/** Estimated road distance (km) and arrival time (minutes) for a provider driving from one point to another. */
export function estimateTrip(from: LatLng, to: LatLng): { distance: number; eta: number } {
  const distance = Math.round(distanceKm(from, to) * ROAD_FACTOR * 10) / 10;
  return { distance, eta: Math.max(MIN_ETA, Math.round(distance * MINUTES_PER_KM)) };
}

export const midpoint =(a: LatLng, b: LatLng): LatLng => ({ lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 });
