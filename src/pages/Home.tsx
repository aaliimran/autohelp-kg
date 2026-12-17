import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, LayoutDashboard, LoaderCircle, LocateFixed, MapPin, Phone, Search, Siren, Truck, X } from 'lucide-react';
import { Logo } from '../components/Layout';
import { Pin, UserDot } from '../components/map/markers';
import { Button, card, CopyButton, cx, field, IconButton, Sheet, Skeleton } from '../components/ui';
import type { Key } from '../i18n';
import { PLACES, PROVIDERS, SERVICES, serviceById } from '../lib/data';
import { distanceKm, estimateTrip, isInBishkek } from '../lib/geo';
import { useStore } from '../lib/store';
import type { Place } from '../lib/types';
import { usePlaceSearch } from '../lib/usePlaceSearch';

// The map library is large, so it loads only when a screen with a map opens.
const MapView = lazy(() => import('../components/map/MapView'));

export default function Home() {
  const { t, money, pickup, setPickup, order, createOrder } = useStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [sos, setSos] = useState(false);
  const [creating, setCreating] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<Key | null>(null);
  const here = pickup ?? PLACES[0];
  const needle = query.trim().toLowerCase();
  const landmarks = PLACES.filter((p) => `${p.name} ${p.address}`.toLowerCase().includes(needle));
  const { places: found, loading: searching } = usePlaceSearch(query, here);
  // Known landmarks first (instant), then addresses from the map data, minus the ones already listed.
  const results: Place[] = [
    ...landmarks,
    ...found.filter((f) => !landmarks.some((l) => l.name.toLowerCase() === f.name.toLowerCase() || distanceKm(l, f) < 0.15)),
  ];

  const urgentTow = () => {
    if (order) return navigate(order.status === 'searching' ? '/offers' : '/tracking');
    if (creating) return;
    setCreating(true);
    createOrder({ service: 'tow', pickup: here, destination: PLACES[6], description: t('sosDescription'), price: serviceById('tow')!.base, urgent: true })
      .then(() => navigate('/offers'))
      .catch(() => setCreating(false));
  };

  /**
   * Uses the device position as the pickup place. It is kept in this browser only. Third-party map services
   * see it indirectly: tile requests reveal the area on screen, and routing requests get it rounded to ~110 m.
   */
  const locate = () => {
    setLocateError(null);
    if (!navigator.geolocation) return setLocateError('locationFailed');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const spot = { lat: coords.latitude, lng: coords.longitude };
        if (!isInBishkek(spot)) return setLocateError('outsideBishkek');
        setPickup({ id: 'gps', name: t('myLocation'), address: `${spot.lat.toFixed(4)}, ${spot.lng.toFixed(4)}`, ...spot });
        setOpen(false);
        setQuery('');
      },
      (error) => {
        setLocating(false);
        setLocateError(error.code === error.PERMISSION_DENIED ? 'locationDenied' : 'locationFailed');
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3 md:hidden">
        <Logo />
        <Link to="/dashboard" aria-label={t('dashboard')} className="grid size-11 place-items-center rounded-2xl border border-line bg-card"><LayoutDashboard className="size-5" /></Link>
      </div>
      <h1 className="mb-4 text-[1.7rem] font-extrabold leading-tight tracking-tight md:text-4xl">{t('greeting')}</h1>

      <div className="relative z-30 mb-3">
        <Search className="pointer-events-none absolute left-4 top-3.5 size-5 text-muted" />
        <input className={cx(field, 'px-12')} aria-label={t('searchPlace')} placeholder={open ? t('searchPlace') : `${here.name}, ${here.address}`}
          value={query} onChange={(e) => { setQuery(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} />
        {!open && (
          <IconButton label={t('useMyLocation')} className="!absolute right-1 top-0.5 !border-0 !bg-transparent" disabled={locating} onClick={locate}>
            {locating ? <LoaderCircle className="size-5 animate-spin" /> : <LocateFixed className="size-5 text-accent" />}
          </IconButton>
        )}
        {open && (
          <>
            <IconButton label={t('close')} className="!absolute right-1 top-0.5 !border-0 !bg-transparent" onClick={() => { setOpen(false); setQuery(''); }}><X className="size-5" /></IconButton>
            <ul className={cx(card, 'absolute inset-x-0 top-14 max-h-72 overflow-y-auto p-2')}>
              {results.map((p) => (
                <li key={p.id}>
                  <button type="button" className="flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-raised"
                    onClick={() => { setPickup(p); setOpen(false); setQuery(''); }}>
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
      {locateError && <p role="alert" className="-mt-1 mb-3 text-sm text-danger">{t(locateError)}</p>}

      <div className="lg:grid lg:grid-cols-[1fr_360px] lg:gap-6">
        <div className="relative h-[52vh] min-h-80 overflow-hidden rounded-3xl border border-fg/5 lg:h-[calc(100dvh-13rem)]">
          <Suspense fallback={<Skeleton className="h-full w-full !rounded-none" />}>
            <MapView className="h-full w-full" center={here} markers={[
              { id: 'me', lat: here.lat, lng: here.lng, label: t('you'), node: <UserDot /> },
              ...PROVIDERS.map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, label: `${p.name}, ${estimateTrip(p, here).eta} ${t('min')}`, onClick: () => navigate(`/provider/${p.id}`), node: <Pin><Truck className="size-5" /></Pin> })),
            ]}>
              <div className="absolute bottom-3 left-3 z-20 rounded-full border border-line bg-card/95 px-3 py-2 text-sm font-bold">
                <span className="mr-2 inline-block size-2 rounded-full bg-accent" />{t('nearby')}: {PROVIDERS.length}
              </div>
              <button type="button" onClick={() => setSos(true)} className="absolute bottom-3 right-3 z-20 flex size-18 flex-col items-center justify-center rounded-full border-4 border-danger/30 bg-danger bg-clip-padding text-sm font-extrabold text-white shadow-xl shadow-danger/30 transition active:scale-95">
                <Siren className="size-6" />{t('sos')}
              </button>
            </MapView>
          </Suspense>
        </div>

        <section className="mt-5 lg:mt-0">
          <h2 className="mb-3 font-extrabold">{t('services')}</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            {SERVICES.map(({ id, icon: Icon, base }) => (
              <Link key={id} to={`/request/${id}`} className={cx(card, 'group flex flex-col gap-3 p-4 transition last:col-span-2 last:flex-row last:items-center hover:-translate-y-0.5 hover:border-accent/50 active:scale-[.98] lg:flex-row lg:items-center lg:last:col-span-1')}>
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent/10 text-accent transition group-hover:bg-accent group-hover:text-ink"><Icon className="size-6" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold leading-snug">{t(`s_${id}`)}</span>
                  <span className="mt-0.5 block text-sm text-muted">{t('from')} {money(Math.min(...serviceById(id)!.offers, base))}</span>
                </span>
                <ChevronRight className="hidden size-5 text-muted lg:block" />
              </Link>
            ))}
          </div>
        </section>
      </div>

      {sos && (
        <Sheet title={t('sosTitle')} onClose={() => setSos(false)}>
          <p className="mb-4 text-muted">{t('sosText')}</p>
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-raised p-3">
            <Phone className="size-6 text-danger" />
            <div className="min-w-0 flex-1"><a href="tel:112" className="block select-all text-2xl font-extrabold">112</a><span className="text-sm text-muted">{t('sosCall')}</span></div>
            <CopyButton text="112" />
          </div>
          <Button className="w-full !bg-danger !text-white" loading={creating} onClick={urgentTow}><Siren className="size-5" />{order ? t('openOrder') : `${t('sosTow')} · ${money(serviceById('tow')!.base)}`}</Button>
        </Sheet>
      )}
    </>
  );
}
