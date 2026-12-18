import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BatteryCharging, ChevronRight, CircleDot, LayoutDashboard, LoaderCircle, LocateFixed, Phone, Siren, Truck } from 'lucide-react';
import { Logo } from '../components/Layout';
import { Pin, UserDot } from '../components/map/markers';
import PlaceField from '../components/PlaceField';
import { Button, card, CopyButton, cx, IconButton, Sheet, Skeleton } from '../components/ui';
import type { Key } from '../i18n';
import { PLACES, PROVIDERS, SERVICES, serviceById } from '../lib/data';
import { estimateTrip, isInBishkek } from '../lib/geo';
import { usePersistentState } from '../lib/persist';
import { useStore } from '../lib/store';

// The map library is large, so it loads only when a screen with a map opens.
const MapView = lazy(() => import('../components/map/MapView'));

// The three situations that account for most calls: one tap and the request form is open.
const QUICK = [
  { to: '/request/battery?issue=noStart', icon: BatteryCharging, label: 'quickNoStart' },
  { to: '/request/tire', icon: CircleDot, label: 'quickTire' },
  { to: '/request/tow', icon: Truck, label: 'quickTow' },
] as const;

export default function Home() {
  const { t, money, pickup, setPickup, order, createOrder } = useStore();
  const navigate = useNavigate();
  const [sos, setSos] = useState(false);
  const [creating, setCreating] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<Key | null>(null);
  const [onboarded, setOnboarded] = usePersistentState('onboarded', false);
  const here = pickup ?? PLACES[0];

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

      {!onboarded && (
        <section aria-label={t('howTitle')} className={cx(card, 'mb-4 p-4')}>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="font-extrabold">{t('howTitle')}</h2>
            <Button variant="secondary" className="!min-h-9 !px-3 text-sm" onClick={() => setOnboarded(true)}>{t('gotIt')}</Button>
          </div>
          <ol className="space-y-1.5 text-sm text-muted">
            {(['how1', 'how2', 'how3'] as const).map((key, i) => (
              <li key={key} className="flex gap-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent/15 text-xs font-bold text-accent">{i + 1}</span>{t(key)}
              </li>
            ))}
          </ol>
        </section>
      )}

      <div role="group" aria-label={t('quickTitle')} className="mb-3 grid grid-cols-3 gap-2">
        {QUICK.map(({ to, icon: Icon, label }) => (
          <Link key={to} to={to} className={cx(card, 'flex min-h-24 flex-col items-center justify-center gap-2 px-2 py-3 text-center transition hover:border-accent/50 active:scale-[.98]')}>
            <span className="grid size-11 place-items-center rounded-2xl bg-accent/10 text-accent"><Icon className="size-6" /></span>
            <span className="text-sm font-extrabold leading-tight">{t(label)}</span>
          </Link>
        ))}
      </div>

      <PlaceField className="z-30 mb-3" value={here} onSelect={setPickup} near={here} ariaLabel={t('searchPlace')}
        trailing={(
          <IconButton label={t('useMyLocation')} className="!absolute right-1 top-0.5 !border-0 !bg-transparent" disabled={locating} onClick={locate}>
            {locating ? <LoaderCircle className="size-5 animate-spin" /> : <LocateFixed className="size-5 text-accent" />}
          </IconButton>
        )} />
      {locateError && <p role="alert" className="-mt-1 mb-3 text-sm text-danger">{t(locateError)}</p>}

      <div className="lg:grid lg:grid-cols-[1fr_360px] lg:gap-6">
        <div className="relative h-[48vh] min-h-80 overflow-hidden rounded-3xl border border-fg/5 lg:h-[calc(100dvh-13rem)]">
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
