import { useState, type ReactNode } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import { useStore } from '../lib/store';
import type { LatLng, Place } from '../lib/types';
import { usePlaceResults } from '../lib/usePlaceSearch';
import { card, cx, field, IconButton } from './ui';

/**
 * A place picker: shows the chosen place, and opens a search (landmarks instantly, other addresses as you type).
 * `trailing` is shown at the right end of the field while it is closed, for example a "my location" button.
 */
export default function PlaceField({ value, onSelect, near, ariaLabel, trailing, className }: {
  value: Place;
  onSelect: (place: Place) => void;
  near: LatLng;
  ariaLabel: string;
  trailing?: ReactNode;
  className?: string;
}) {
  const { t } = useStore();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const { results, searching } = usePlaceResults(query, near);
  const close = () => { setOpen(false); setQuery(''); };

  return (
    <div className={cx('relative', className)}>
      <Search className="pointer-events-none absolute left-4 top-3.5 size-5 text-muted" />
      <input className={cx(field, 'px-12')} aria-label={ariaLabel} placeholder={open ? ariaLabel : [value.name, value.address].filter(Boolean).join(', ')}
        value={query} onChange={(e) => { setQuery(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} />
      {!open && trailing}
      {open && (
        <>
          <IconButton label={t('close')} className="!absolute right-1 top-0.5 !border-0 !bg-transparent" onClick={close}><X className="size-5" /></IconButton>
          <ul className={cx(card, 'absolute inset-x-0 top-14 max-h-72 overflow-y-auto p-2')}>
            {results.map((p) => (
              <li key={p.id}>
                <button type="button" className="flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-raised" onClick={() => { onSelect(p); close(); }}>
                  <MapPin className="size-5 shrink-0 text-accent" />
                  <span><span className="block font-bold">{p.name}</span><span className="block text-sm text-muted">{p.address}</span></span>
                </button>
              </li>
            ))}
            {!results.length && <li className="p-4 text-sm text-muted">{searching ? t('searchingPlaces') : t('nothingFound')}</li>}
            {!!results.length && searching && <li className="px-4 py-2 text-xs text-muted">{t('searchingPlaces')}</li>}
          </ul>
        </>
      )}
    </div>
  );
}
