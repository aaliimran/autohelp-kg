import { describe, expect, it } from 'vitest';
import { PLACES } from './data';
import { isSameSpot, mergePlaces, searchLandmarks } from './places';
import type { Place } from './types';

const place = (id: string, name: string, lat: number, lng: number): Place => ({ id, name, address: '', lat, lng });

describe('searchLandmarks', () => {
  it('matches by name, ignoring case', () => {
    expect(searchLandmarks('ошский').map((p) => p.id)).toEqual(['osh']);
    expect(searchLandmarks('ASIA').map((p) => p.id)).toEqual(['asia']);
  });

  it('matches by address', () => {
    expect(searchLandmarks('Ибраимова').map((p) => p.id)).toEqual(['dordoi']);
  });

  it('lists every landmark for an empty text, so the field is useful as soon as it opens', () => {
    expect(searchLandmarks('')).toHaveLength(PLACES.length);
    expect(searchLandmarks('   ')).toHaveLength(PLACES.length);
  });

  it('finds nothing for unknown text', () => {
    expect(searchLandmarks('zzzzqq')).toEqual([]);
  });
});

describe('isSameSpot', () => {
  it('treats points a few metres apart as one place and points 300 m apart as two', () => {
    const a = { lat: 42.876, lng: 74.6 };
    expect(isSameSpot(a, { lat: 42.8761, lng: 74.6001 })).toBe(true);
    expect(isSameSpot(a, { lat: 42.8787, lng: 74.6 })).toBe(false);
  });
});

describe('mergePlaces', () => {
  const alatoo = PLACES[0];

  it('keeps landmarks first and in order', () => {
    const merged = mergePlaces([PLACES[1], PLACES[0]], [place('osm:1', 'Кафе', 42.9, 74.5)]);
    expect(merged.map((p) => p.id)).toEqual(['tsum', 'alatoo', 'osm:1']);
  });

  it('drops a found place that has the same name as a landmark', () => {
    const merged = mergePlaces([alatoo], [place('osm:1', 'ПЛОЩАДЬ АЛА-ТОО', 42.9, 74.5)]);
    expect(merged.map((p) => p.id)).toEqual(['alatoo']);
  });

  it('drops a found place that stands on a landmark', () => {
    const merged = mergePlaces([alatoo], [place('osm:2', 'Фонтан', alatoo.lat + 0.0005, alatoo.lng)]);
    expect(merged.map((p) => p.id)).toEqual(['alatoo']);
  });

  it('keeps found places that are elsewhere', () => {
    const merged = mergePlaces([alatoo], [place('osm:3', 'Кафе', alatoo.lat + 0.02, alatoo.lng)]);
    expect(merged.map((p) => p.id)).toEqual(['alatoo', 'osm:3']);
  });

  it('works with no landmarks', () => {
    expect(mergePlaces([], [place('osm:4', 'Кафе', 42.9, 74.5)]).map((p) => p.id)).toEqual(['osm:4']);
  });
});
