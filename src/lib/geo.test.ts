import { describe, expect, it } from 'vitest';
import { along, distanceKm, midpoint } from './geo';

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
