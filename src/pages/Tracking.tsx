import { lazy, Suspense, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Check, CircleCheck, FastForward, Flag, LoaderCircle, Phone, Star, Truck } from 'lucide-react';
import { Pin, UserDot, type Marker } from '../components/map/markers';
import { Avatar, Button, card, ConfirmButton, CopyButton, cx, EmptyState, PageHeader, Rating, Skeleton } from '../components/ui';
import { providerById } from '../lib/data';
import { along, midpoint } from '../lib/geo';
import { useStore } from '../lib/store';
import type { Order, Status } from '../lib/types';
import { useRoute } from '../lib/useRoute';

const MapView = lazy(() => import('../components/map/MapView'));

const STEPS: Status[] = ['searching', 'accepted', 'enroute', 'inprogress', 'completed'];

export default function Tracking() {
  const { t, order } = useStore();
  const navigate = useNavigate();

  if (!order) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title={t('tracking')} to="/" />
        <EmptyState icon={Truck} title={t('noOrder')} text={t('noOrderText')} action={<Button onClick={() => navigate('/')}>{t('goHome')}</Button>} />
      </div>
    );
  }
  if (order.status === 'searching' || !order.providerId) return <Navigate to="/offers" replace />;
  return <ActiveTracking order={order} providerId={order.providerId} />;
}

function ActiveTracking({ order, providerId }: { order: Order; providerId: string }) {
  const { t, money, nextStage, finishOrder, cancelOrder } = useStore();
  const navigate = useNavigate();
  const [stars, setStars] = useState(0);

  const provider = providerById(providerId)!;
  const offer = order.offers.find((o) => o.providerId === provider.id)!;
  const { pickup, destination } = order;
  // Real roads: the provider drives to the customer, then (for a tow) on to the destination.
  const toPickup = useRoute(provider, pickup) ?? [provider, pickup];
  const toDestination = useRoute(pickup, destination);
  const { at, rest } = along(toPickup, order.progress);
  const step = STEPS.indexOf(order.status);
  const eta = Math.max(1, Math.ceil(offer.eta * (1 - order.progress)));
  const markers: Marker[] = [
    { id: 'me', lat: pickup.lat, lng: pickup.lng, label: pickup.name, node: <UserDot /> },
    { id: 'p', lat: at.lat, lng: at.lng, label: provider.name, node: <Pin tone="accent"><Truck className="size-5" /></Pin> },
    ...(destination ? [{ id: 'd', lat: destination.lat, lng: destination.lng, label: destination.name, node: <Pin tone="white"><Flag className="size-5" /></Pin> }] : []),
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={`${t('tracking')} · ${order.id}`} to="/" />
      <div className="grid gap-3 lg:grid-cols-[1fr_380px]">
        <div className="h-72 overflow-hidden rounded-3xl border border-fg/5 lg:h-full lg:min-h-[560px]">
          <Suspense fallback={<Skeleton className="h-full w-full !rounded-none" />}>
            <MapView className="h-full w-full" center={midpoint(provider, pickup)} fit={[provider, pickup, ...(destination ? [destination] : [])]} markers={markers}
              route={order.status === 'completed' ? undefined : rest} dashed={toDestination} />
          </Suspense>
        </div>

        <div className="min-w-0 space-y-3">
          <div className={cx(card, 'p-5')} aria-live="polite">
            <p className="text-sm font-bold text-muted">{t(`st_${order.status}`)}</p>
            {order.status === 'completed' ? (
              <p className="mt-1 flex items-center gap-2 text-2xl font-extrabold"><CircleCheck className="size-7 text-accent" />{money(order.agreed!)}</p>
            ) : order.status === 'inprogress' ? (
              <p className="mt-1 text-2xl font-extrabold">{t('arrived')}</p>
            ) : (
              <p className="mt-1 text-2xl font-extrabold tabular-nums">{t('arrivesIn')} <span className="text-accent">{eta} {t('min')}</span></p>
            )}
            <p className="mt-1 text-sm text-muted">{pickup.name}, {pickup.address}{destination && ` → ${destination.name}`}</p>
          </div>

          <ol className={cx(card, 'p-5')}>
            {STEPS.map((s, i) => {
              const passed = i < step || order.status === 'completed';
              const current = i === step && !passed;
              return (
                <li key={s} aria-current={current ? 'step' : undefined} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < STEPS.length - 1 && <span className={cx('absolute left-[11px] top-6 h-full w-0.5', passed ? 'bg-accent' : 'bg-line')} />}
                  <span className={cx('relative grid size-6 shrink-0 place-items-center rounded-full border-2', passed ? 'border-accent bg-accent text-ink' : current ? 'border-accent bg-card text-accent' : 'border-line bg-card')}>
                    {passed ? <Check className="size-3.5" strokeWidth={3.5} /> : current && <LoaderCircle className="size-3.5 animate-spin" />}
                  </span>
                  <span className={cx('text-sm', current ? 'font-extrabold' : passed ? 'font-semibold' : 'text-muted')}>{t(`st_${s}`)}</span>
                </li>
              );
            })}
          </ol>

          <div className={cx(card, 'p-4')}>
            <div className="flex items-center gap-3">
              <Link to={`/provider/${provider.id}`}><Avatar provider={provider} /></Link>
              <div className="min-w-0 flex-1">
                <p className="truncate font-extrabold">{provider.name}</p>
                <p className="text-sm text-muted"><Rating value={provider.rating} /> · {order.service === 'tow' ? provider.tow : provider.van}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-3 rounded-2xl bg-raised py-1 pl-4 pr-1">
              <Phone className="size-5 text-accent" /><span className="min-w-0 flex-1 select-all font-bold">{provider.phone}</span><CopyButton text={provider.phone} />
            </div>
            <p className="mt-3 flex justify-between text-sm"><span className="text-muted">{t('toPay')}</span><b>{money(order.agreed!)}</b></p>
          </div>

          {order.status === 'completed' ? (
            <div className={cx(card, 'animate-rise p-5 text-center')}>
              <h3 className="font-extrabold">{t('rate')}</h3>
              <div className="my-3 flex justify-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" aria-label={`${n} / 5`} aria-pressed={stars === n} onClick={() => setStars(n)} className="p-1.5 transition active:scale-90">
                    <Star className={cx('size-8', n <= stars ? 'fill-accent text-accent' : 'text-line')} />
                  </button>
                ))}
              </div>
              <Button className="w-full" onClick={() => { finishOrder(stars); navigate('/history'); }}>{t('done')}</Button>
            </div>
          ) : (
            <>
              <Button variant="secondary" className="w-full" onClick={nextStage}><FastForward className="size-5" />{t('nextStage')}</Button>
              {order.status !== 'inprogress' && <ConfirmButton className="w-full" label={t('cancelOrder')} confirmLabel={t('confirmCancel')} onConfirm={() => { cancelOrder(); navigate('/'); }} />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
