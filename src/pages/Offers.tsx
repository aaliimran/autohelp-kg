import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Radar, SearchX, Truck } from 'lucide-react';
import ProviderCard from '../components/ProviderCard';
import { Button, card, ConfirmButton, cx, EmptyState, PageHeader, Skeleton } from '../components/ui';
import { MIN_PRICE_SHARE, PROVIDERS, providerById, serviceById } from '../lib/data';
import { useStore } from '../lib/store';

export default function Offers() {
  const { t, money, order, cancelOrder, raisePrice } = useStore();
  const navigate = useNavigate();
  const [sort, setSort] = useState<'price' | 'eta' | 'rating'>('price');

  if (!order) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title={t('offers')} to="/" />
        <EmptyState icon={Truck} title={t('noOrder')} text={t('noOrderText')} action={<Button onClick={() => navigate('/')}>{t('goHome')}</Button>} />
      </div>
    );
  }
  if (order.status !== 'searching') return <Navigate to="/tracking" replace />;

  const base = serviceById(order.service)!.base;
  const tooLow = order.price < base * MIN_PRICE_SHARE;
  const offers = [...order.offers].sort((a, b) =>
    sort === 'price' ? a.price - b.price : sort === 'eta' ? a.eta - b.eta : providerById(b.providerId)!.rating - providerById(a.providerId)!.rating);
  const waiting = !tooLow && PROVIDERS.some((p) => !order.offers.some((o) => o.providerId === p.id));

  return (
    <div className="mx-auto max-w-xl space-y-3">
      <PageHeader title={t('offers')} to="/" />
      <div className={cx(card, 'flex items-center gap-4 p-4')}>
        <span className="relative grid size-12 shrink-0 place-items-center">
          {waiting && <span className="animate-radar absolute size-16 rounded-full border-2 border-accent" />}
          <Radar className="size-7 text-accent" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-extrabold">{t(`s_${order.service}`)}{order.urgent && <span className="ml-2 rounded-full bg-danger px-2 py-0.5 text-xs text-white">{t('urgent')}</span>}</h2>
          <p className="truncate text-sm text-muted">{order.pickup.name}, {order.pickup.address}</p>
          <p className="text-sm text-muted">{t('yourPrice')}: <b className="text-fg">{money(order.price)}</b></p>
        </div>
      </div>

      {offers.length > 1 && (
        <div className="flex gap-2">
          {(['price', 'eta', 'rating'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={sort === s} onClick={() => setSort(s)}
              className={cx('rounded-full border px-4 py-2 text-sm font-bold transition', sort === s ? 'border-accent bg-accent text-ink' : 'border-line text-muted')}>
              {t(s === 'price' ? 'sortPrice' : s === 'eta' ? 'sortEta' : 'sortRating')}
            </button>
          ))}
        </div>
      )}

      {offers.map((offer, i) => <ProviderCard key={offer.providerId} offer={offer} provider={providerById(offer.providerId)!} best={i === 0 && offers.length > 1} />)}

      {waiting && (
        <div className={cx(card, 'p-4')} aria-live="polite">
          <div className="flex items-center gap-3">
            <Skeleton className="size-14 !rounded-full" />
            <div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
            <Skeleton className="h-6 w-20" />
          </div>
          {!offers.length && <p className="mt-4 text-center text-sm"><b className="block">{t('searching')}</b><span className="text-muted">{t('offersSoon')}</span></p>}
        </div>
      )}

      {tooLow && !offers.length && (
        <EmptyState icon={SearchX} title={t('noOffers')} text={t('noOffersText')} action={<Button onClick={() => raisePrice(base)}>{t('raise')} {money(base)}</Button>} />
      )}

      <ConfirmButton className="w-full" label={t('cancelOrder')} confirmLabel={t('confirmCancel')} onConfirm={() => { cancelOrder(); navigate('/'); }} />
    </div>
  );
}
