import { describe, expect, it } from 'vitest';
import { along, BISHKEK_BOUNDS, distanceKm, estimateTrip, isInBishkek, midpoint } from './geo';

const origin = { lat: 0, lng: 0 };

describe('distanceKm', () => {
  it('is about 111 km per degree at the equator', () => {
    expect(distanceKm(origin, { lat: 1, lng: 0 })).toBeCloseTo(111.32, 1);
    expect(distanceKm(origin, { lat: 0, lng: 1 })).toBeCloseTo(111.32, 1);
  });

  it('shrinks east-west distances away from the equator', () => {
    const eastWestAtBishkek = distanceKm({ lat: 42.87, lng: 74.6 }, { lat: 42.87, lng: 74.7 });
    expect(eastWestAtBishkek).toBeCloseTo(8.17, 1);
  });

  it('matches a known pair: Ala-Too Square to Osh Bazaar is about 2.5 km', () => {
    const km = distanceKm({ lat: 42.87607, lng: 74.60368 }, { lat: 42.87515, lng: 74.56982 });
    expect(km).toBeGreaterThan(2.4);
    expect(km).toBeLessThan(2.8);
  });
});

describe('along', () => {
  const lShape = [origin, { lat: 0, lng: 2 }, { lat: 2, lng: 2 }];

  it('starts at the first point and keeps the whole path ahead', () => {
    const { at, rest } = along(lShape, 0);
    expect(at).toEqual(origin);
    expect(rest).toEqual([origin, ...lShape.slice(1)]);
  });

  it('ends at the last point with nothing ahead', () => {
    const { at, rest } = along(lShape, 1);
    expect(at).toEqual({ lat: 2, lng: 2 });
    expect(rest).toEqual([{ lat: 2, lng: 2 }]);
  });

  it('measures progress by length, not by number of points', () => {
    const quarter = along(lShape, 0.25).at;
    expect(quarter.lat).toBeCloseTo(0);
    expect(quarter.lng).toBeCloseTo(1);
    const threeQuarters = along(lShape, 0.75).at;
    expect(threeQuarters.lat).toBeCloseTo(1);
    expect(threeQuarters.lng).toBeCloseTo(2);
  });

  it('the remaining path starts at the current position', () => {
    const { at, rest } = along(lShape, 0.75);
    expect(rest[0]).toEqual(at);
    expect(rest.at(-1)).toEqual({ lat: 2, lng: 2 });
  });

  it('clamps progress outside 0..1', () => {
    expect(along(lShape, -1).at).toEqual(origin);
    expect(along(lShape, 5).at).toEqual({ lat: 2, lng: 2 });
  });

  it('works on a single segment and ignores zero-length segments', () => {
    const duplicated = [origin, origin, { lat: 0, lng: 4 }];
    expect(along(duplicated, 0.5).at.lng).toBeCloseTo(2);
  });
});

describe('midpoint', () => {
  it('is halfway between two points', () => {
    expect(midpoint({ lat: 0, lng: 0 }, { lat: 2, lng: 4 })).toEqual({ lat: 1, lng: 2 });
  });
});

describe('isInBishkek', () => {
  it('accepts the centre and the landmarks of the city', () => {
    expect(isInBishkek({ lat: 42.87607, lng: 74.60368 })).toBe(true); // Ala-Too Square
    expect(isInBishkek({ lat: 42.85571, lng: 74.58498 })).toBe(true); // Asia Mall
  });

  it('rejects other cities and the countryside', () => {
    expect(isInBishkek({ lat: 40.5283, lng: 72.797 })).toBe(false); // Osh
    expect(isInBishkek({ lat: 55.7558, lng: 37.6173 })).toBe(false); // Moscow
    expect(isInBishkek({ lat: 42.65, lng: 74.6 })).toBe(false); // south of the city, in the mountains
  });

  it('includes the edges of the bounds', () => {
    expect(isInBishkek({ lat: BISHKEK_BOUNDS.south, lng: BISHKEK_BOUNDS.west })).toBe(true);
    expect(isInBishkek({ lat: BISHKEK_BOUNDS.north, lng: BISHKEK_BOUNDS.east })).toBe(true);
  });
});

describe('estimateTrip', () => {
  it('gives a longer road distance than the straight line, and a matching time', () => {
    const provider = { lat: 42.87681, lng: 74.58692 };
    const customer = { lat: 42.87607, lng: 74.60368 };
    const straight = distanceKm(provider, customer);
    const { distance, eta } = estimateTrip(provider, customer);
    expect(distance).toBeGreaterThan(straight);
    expect(distance).toBeCloseTo(1.8, 1);
    expect(eta).toBe(6);
  });

  it('never promises an arrival in under 3 minutes', () => {
    expect(estimateTrip(origin, origin)).toEqual({ distance: 0, eta: 3 });
  });

  it('grows with distance', () => {
    const customer = { lat: 42.87607, lng: 74.60368 };
    const near = estimateTrip({ lat: 42.877, lng: 74.606 }, customer);
    const far = estimateTrip({ lat: 42.855, lng: 74.586 }, customer);
    expect(far.distance).toBeGreaterThan(near.distance);
    expect(far.eta).toBeGreaterThan(near.eta);
  });
});
