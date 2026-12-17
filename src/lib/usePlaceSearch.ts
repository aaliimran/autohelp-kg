import { useEffect, useState } from 'react';
import { backend } from './backend';
import { mergePlaces, searchLandmarks } from './places';
import type { LatLng, Place } from './types';

const DEBOUNCE_MS = 350;
const MIN_QUERY_LENGTH = 2;

/** Search-as-you-type: waits for a pause in typing, and ignores answers to queries that are no longer current. */
export function usePlaceSearch(query: string, near: LatLng): { places: Place[]; loading: boolean } {
  const text = query.trim();
  const active = text.length >= MIN_QUERY_LENGTH;
  const [answer, setAnswer] = useState<{ text: string; places: Place[] }>({ text: '', places: [] });

  useEffect(() => {
    if (!active) return;
    let current = true;
    const timer = setTimeout(() => {
      backend.searchPlaces(text, near).then((places) => { if (current) setAnswer({ text, places }); });
    }, DEBOUNCE_MS);
    return () => { current = false; clearTimeout(timer); };
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const fresh = active && answer.text === text;
  return { places: fresh ? answer.places : [], loading: active && !fresh };
}

/** Everything a place field offers for a text: instant landmarks plus addresses from the search service. */
export function usePlaceResults(query: string, near: LatLng): { results: Place[]; searching: boolean } {
  const { places, loading } = usePlaceSearch(query, near);
  return { results: mergePlaces(searchLandmarks(query), places), searching: loading };
}
