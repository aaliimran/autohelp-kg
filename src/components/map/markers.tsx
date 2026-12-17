import type { ReactNode } from 'react';
import type { LatLng } from '../../lib/types';
import { cx } from '../ui';

// Kept apart from MapView so pages can build markers without pulling the map library into the main bundle.
export interface Marker extends LatLng { id: string; node: ReactNode; label: string; onClick?: () => void }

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
