import { useEffect, useState } from 'react';
import { backend } from './backend';
import type { LatLng } from './types';

/**
 * The road route between two points. Until the real route arrives (or if it never does)
 * this is a straight line, so the map always has something sensible to draw.
 */
export function useRoute(from: LatLng | undefined, to: LatLng | undefined): LatLng[] | undefined {
  const [loaded, setLoaded] = useState<{ key: string; path: LatLng[] }>();
  const key = from && to ? `${from.lat},${from.lng}>${to.lat},${to.lng}` : '';

  useEffect(() => {
    if (!from || !to) return;
    let current = true;
    backend.route(from, to).then((path) => { if (current) setLoaded({ key, path }); });
    return () => { current = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!from || !to) return undefined;
  return loaded?.key === key ? loaded.path : [from, to];
}
