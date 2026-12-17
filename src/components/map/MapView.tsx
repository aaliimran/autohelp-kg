import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AttributionControl, LngLatBounds, Map as MapLibreMap, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import { useStore } from '../../lib/store';
import type { LatLng } from '../../lib/types';
import { useResolvedTheme } from '../../lib/useResolvedTheme';
import { cx, IconButton } from '../ui';
import type { Marker } from './markers';

// MapLibre looks for its worker next to its own chunk, where Vite does not put it. Import it as an asset and say where it is.
setWorkerUrl(workerUrl);

// OpenFreeMap: free vector tiles built from OpenStreetMap, no API key. The attribution control stays visible, as the licences require.
const STYLES = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
} as const;

interface Props {
  center: LatLng;
  zoom?: number;
  /** When given, the camera frames all of these points instead of using `center` and `zoom`. */
  fit?: LatLng[];
  markers: Marker[];
  route?: LatLng[];
  dashed?: LatLng[];
  children?: ReactNode;
  className?: string;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Zoom 12 shows about 2.7 km each way on a phone: the customer and all nearby providers fit on screen.
export default function MapView({ center, zoom = 12, fit, markers, route, dashed, children, className }: Props) {
  const { t } = useStore();
  const theme = useResolvedTheme();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const styleUrl = useRef<string>(STYLES[theme]);
  const skipFirstAim = useRef(true);
  const collapseRef = useRef<(() => void) | null>(null);
  const [failed, setFailed] = useState(false);
  const [, setFrame] = useState(0); // bumps whenever the map moves, so overlays are projected again
  const [moving, setMoving] = useState(false);
  const fitKey = fit?.map((p) => `${p.lat},${p.lng}`).join('|');

  /** Points the camera at the requested area. */
  const aim = (map: MapLibreMap, animate: boolean) => {
    const duration = animate && !reducedMotion() ? 600 : 0;
    if (fit && fit.length > 1) {
      const bounds = new LngLatBounds();
      fit.forEach((p) => bounds.extend([p.lng, p.lat]));
      map.fitBounds(bounds, { padding: 70, maxZoom: 15, duration });
    } else {
      map.easeTo({ center: [center.lng, center.lat], zoom, duration });
    }
  };

  useEffect(() => {
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: container.current!,
        style: styleUrl.current,
        center: [center.lng, center.lat],
        zoom,
        minZoom: 10,
        maxZoom: 18,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch {
      setFailed(true); // no WebGL: show a message instead of crashing the page
      return;
    }
    map.touchZoomRotate.disableRotation();
    map.addControl(new AttributionControl({ compact: true }), 'top-left');
    // MapLibre opens the credit once a style has loaded. Keep it behind the (i) button so it does not cover the zoom buttons.
    const collapseCredit = () => {
      const credit = container.current?.querySelector('.maplibregl-ctrl-attrib');
      credit?.removeAttribute('open');
      credit?.classList.remove('maplibregl-compact-show');
    };
    collapseCredit();
    map.once('load', collapseCredit);
    map.once('idle', collapseCredit);
    collapseRef.current = collapseCredit;
    const redraw = () => setFrame((n) => n + 1);
    map.on('move', redraw);
    map.on('resize', redraw);
    map.on('movestart', () => setMoving(true));
    map.on('moveend', () => { setMoving(false); redraw(); });
    map.on('error', () => {}); // a blocked tile or style must never break the screen
    if (fit && fit.length > 1) aim(map, false);
    mapRef.current = map;
    redraw();
    return () => { map.remove(); mapRef.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (skipFirstAim.current) { skipFirstAim.current = false; return; }
    aim(map, true);
  }, [center.lat, center.lng, zoom, fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current;
    if (!map || styleUrl.current === STYLES[theme]) return;
    styleUrl.current = STYLES[theme];
    map.setStyle(STYLES[theme]);
    map.once('idle', () => collapseRef.current?.());
  }, [theme]);

  const project = (p: LatLng) => {
    const point = mapRef.current?.project([p.lng, p.lat]);
    return point && { x: point.x, y: point.y };
  };
  const polyline = (path: LatLng[]) => path.map(project).filter((p) => p !== undefined).map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className={cx('relative isolate overflow-hidden bg-[var(--map-bg)]', className)}>
      {failed ? (
        <div role="status" className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted">{t('mapUnavailable')}</div>
      ) : (
        <>
          {/* MapLibre forces `position: relative` on its container, so the size comes from this wrapper. */}
          <div className="absolute inset-0">
            <div ref={container} role="img" aria-label={t('mapLabel')} className="h-full w-full" />
          </div>
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
            {dashed && <polyline points={polyline(dashed)} fill="none" stroke="var(--color-fg)" strokeOpacity=".6" strokeWidth="5" strokeDasharray="4 10" strokeLinecap="round" />}
            {route && <polyline points={polyline(route)} fill="none" stroke="var(--color-accent)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
          {markers.map((m) => {
            const position = project(m);
            return position && (
              <button key={m.id} type="button" aria-label={m.label} title={m.label} onClick={m.onClick}
                className={cx('absolute z-10 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-500 ease-linear', moving && '!transition-none')}
                style={{ left: position.x, top: position.y }}>
                {m.node}
              </button>
            );
          })}
          <div className="absolute right-3 top-3 z-20 flex flex-col gap-2">
            <IconButton label={t('zoomIn')} onClick={() => mapRef.current?.zoomIn()}><Plus className="size-5" /></IconButton>
            <IconButton label={t('zoomOut')} onClick={() => mapRef.current?.zoomOut()}><Minus className="size-5" /></IconButton>
            <IconButton label={t('locate')} onClick={() => mapRef.current && aim(mapRef.current, true)}><LocateFixed className="size-5 text-accent" /></IconButton>
          </div>
        </>
      )}
      {children}
    </div>
  );
}
