import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LocateFixed, Minus, Plus } from 'lucide-react';
import { useStore } from '../lib/store';
import type { Point } from '../lib/types';
import { cx, IconButton } from './ui';

export interface Marker extends Point { id: string; node: ReactNode; label: string; onClick?: () => void }

// Schematic map of central Bishkek. Swap for 2GIS or MapLibre tiles in production.
const H: [number, string, boolean][] = [
  [250, 'пр. Жибек Жолу', true], [360, 'ул. Фрунзе', false], [470, 'пр. Чуй', true], [540, 'ул. Киевская', false], [610, 'ул. Токтогула', false],
  [680, 'ул. Московская', false], [750, 'ул. Боконбаева', false], [820, 'ул. Горького', false], [900, 'ул. Ахунбаева', true], [1050, 'Южная магистраль', true],
];
const V: [number, string, boolean][] = [
  [170, 'Молодая Гвардия', false], [330, 'пр. Манаса', true], [420, 'ул. Исанова', false], [590, 'бул. Эркиндик', false],
  [660, 'ул. Абдрахманова', true], [780, 'ул. Ибраимова', false], [900, 'ул. Алматинская', false],
];
const PARKS = [[596, 270, 58, 180], [430, 370, 120, 90], [794, 620, 90, 54], [240, 910, 150, 90]];

export default function MapView({ center, markers, route, dashed, children, className }: {
  center: Point; markers: Marker[]; route?: Point[]; dashed?: Point[]; children?: ReactNode; className?: string;
}) {
  const { t } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 390, h: 400 });
  const [zoom, setZoom] = useState(0.7);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  useEffect(() => {
    const el = box.current!;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { setPan({ x: 0, y: 0 }); }, [center.x, center.y]);

  const k = zoom * Math.max(1, size.w / 700);
  const tx = size.w / 2 - center.x * k + pan.x;
  const ty = size.h / 2 - center.y * k + pan.y;
  const screen = (p: Point) => ({ left: p.x * k + tx, top: p.y * k + ty });
  const line = (pts: Point[]) => pts.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div ref={box} className={cx('relative isolate touch-none select-none overflow-hidden bg-[var(--map-bg)]', className)}
      onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('button')) { drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; e.currentTarget.setPointerCapture(e.pointerId); } }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const limit = 500 * k;
        const clamp = (n: number) => Math.max(-limit, Math.min(limit, n));
        setPan({ x: clamp(d.px + e.clientX - d.x), y: clamp(d.py + e.clientY - d.y) });
      }}
      onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
      <svg width={size.w} height={size.h} className="absolute inset-0 cursor-grab" aria-label={t('mapLabel')}>
        <g transform={`translate(${tx} ${ty}) scale(${k})`}>
          <rect x="-800" y="-800" width="2800" height="2800" fill="var(--map-bg)" />
          {Array.from({ length: 30 }, (_, i) => -500 + i * 75).map((n) => (
            <path key={n} d={`M${n} -600V1800M-600 ${n}H1800`} stroke="var(--map-grid)" strokeWidth="3" />
          ))}
          {PARKS.map(([x, y, w, h]) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx="10" fill="var(--map-park)" />)}
          <rect x="540" y="482" width="72" height="46" rx="6" fill="var(--map-block)" />
          <path d="M960 -600C930 200 1010 700 940 1800" fill="none" stroke="var(--map-river)" strokeWidth="26" />
          {H.map(([y, , major]) => <path key={y} d={`M-600 ${y}H1800`} stroke={major ? 'var(--map-road-major)' : 'var(--map-road)'} strokeWidth={major ? 15 : 8} />)}
          {V.map(([x, , major]) => <path key={x} d={`M${x} -600V1800`} stroke={major ? 'var(--map-road-major)' : 'var(--map-road)'} strokeWidth={major ? 15 : 8} />)}
          {H.map(([y, name]) => [60, 690].map((x) => <text key={x + name} x={x + 12} y={y - 11} fill="var(--map-label)" fontSize="13" fontWeight="600">{name}</text>))}
          {V.map(([x, name]) => [300, 900].map((y) => <text key={y + name} transform={`translate(${x - 11} ${y}) rotate(-90)`} fill="var(--map-label)" fontSize="13" fontWeight="600">{name}</text>))}
          <text x="576" y="509" textAnchor="middle" fill="var(--map-label-strong)" fontSize="11" fontWeight="700">Ала-Тоо</text>
          {dashed && <polyline points={line(dashed)} fill="none" stroke="var(--color-fg)" strokeOpacity=".55" strokeWidth="5" strokeDasharray="4 10" strokeLinecap="round" />}
          {route && <polyline points={line(route)} fill="none" stroke="var(--color-accent)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />}
        </g>
      </svg>
      {markers.map((m) => (
        <button key={m.id} type="button" aria-label={m.label} title={m.label} onClick={m.onClick}
          className={cx('absolute z-10 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-500 ease-linear', !!drag.current && '!transition-none')}
          style={screen(m)}>
          {m.node}
        </button>
      ))}
      <div className="absolute right-3 top-3 z-20 flex flex-col gap-2">
        <IconButton label={t('zoomIn')} onClick={() => setZoom((z) => Math.min(1.8, z * 1.25))}><Plus className="size-5" /></IconButton>
        <IconButton label={t('zoomOut')} onClick={() => setZoom((z) => Math.max(0.45, z / 1.25))}><Minus className="size-5" /></IconButton>
        <IconButton label={t('locate')} onClick={() => { setPan({ x: 0, y: 0 }); setZoom(0.7); }}><LocateFixed className="size-5 text-accent" /></IconButton>
      </div>
      {children}
    </div>
  );
}

export function UserDot() {
  return (
    <span className="relative grid size-6 place-items-center">
      <span className="animate-radar absolute size-16 rounded-full bg-accent/40" />
      <span className="relative size-5 rounded-full border-[3px] border-fg bg-accent shadow-lg" />
    </span>
  );
}

export function Pin({ children, tone = 'dark' }: { children: ReactNode; tone?: 'dark' | 'accent' | 'white' }) {
  const tones = { dark: 'bg-card text-accent border-accent', accent: 'bg-accent text-ink border-ink', white: 'bg-fg text-bg border-bg' };
  return <span className={cx('grid size-10 place-items-center rounded-full border-2 shadow-lg shadow-black/60 transition hover:scale-110', tones[tone])}>{children}</span>;
}
