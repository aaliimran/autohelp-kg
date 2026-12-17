import { useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, Car, Clock, Heart, MessageCircle, Phone, UserX, Wallet } from 'lucide-react';
import { Avatar, Button, card, CopyButton, cx, EmptyState, IconButton, PageHeader, Rating } from '../components/ui';
import { PLACES, providerById } from '../lib/data';
import { estimateTrip } from '../lib/geo';
import { useStore } from '../lib/store';

export default function ProviderProfile() {
  const { id = '' } = useParams();
  const { t, money, order, pickup, favorites, toggleFavorite, acceptOffer } = useStore();
  const navigate = useNavigate();
  const provider = providerById(id);

  if (!provider) return <div className="mx-auto max-w-xl"><PageHeader title={t('providerProfile')} to="/" /><EmptyState icon={UserX} title={t('notFound')} text="" /></div>;

  const offer = order?.offers.find((o) => o.providerId === id);
  const open = order?.status === 'searching';
  const fav = favorites.includes(id);
  const rows = [
    { icon: Car, label: t('vehicle'), value: order && order.service !== 'tow' ? provider.van : provider.tow },
    { icon: Clock, label: t('eta'), value: `${offer?.eta ?? estimateTrip(provider, pickup ?? PLACES[0]).eta} ${t('min')}` },
    { icon: Wallet, label: t('price'), value: offer ? money(order?.agreed && order.providerId === id ? order.agreed : offer.price) : '—' },
  ];

  return (
    <div className="mx-auto max-w-xl space-y-3">
      <PageHeader title={t('providerProfile')} right={
        <IconButton label={fav ? t('removeFav') : t('addFav')} aria-pressed={fav} onClick={() => toggleFavorite(id)}>
          <Heart className={cx('size-5', fav && 'fill-accent text-accent')} />
        </IconButton>} />
      <div className={cx(card, 'flex flex-col items-center p-6 text-center')}>
        <Avatar provider={provider} size="size-28" />
        <h2 className="mt-4 text-2xl font-extrabold">{provider.name}</h2>
        <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-accent"><BadgeCheck className="size-4" />{t('verified')}</p>
        <div className="mt-5 grid w-full grid-cols-2 divide-x divide-line">
          <div><div className="text-xl"><Rating value={provider.rating} /></div><div className="text-sm text-muted">{t('rating')}</div></div>
          <div><div className="text-xl font-extrabold tabular-nums">{provider.completed.toLocaleString('ru-RU')}</div><div className="text-sm text-muted">{t('completedOrders')}</div></div>
        </div>
      </div>
      <dl className={cx(card, 'divide-y divide-line px-4')}>
        {rows.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-center gap-3 py-4">
            <Icon className="size-5 shrink-0 text-muted" />
            <dt className="text-muted">{label}</dt>
            <dd className="ml-auto text-right font-bold">{value}</dd>
          </div>
        ))}
        <div className="flex items-center gap-3 py-3">
          <Phone className="size-5 shrink-0 text-muted" />
          <dt className="sr-only">{t('phone')}</dt>
          <dd className="min-w-0 flex-1 select-all font-bold">{provider.phone}</dd>
          <CopyButton text={provider.phone} />
        </div>
      </dl>
      {offer && open ? (
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <Button variant="secondary" aria-label={t('chat')} onClick={() => navigate(`/chat/${id}`)}><MessageCircle className="size-5" /></Button>
          <Button onClick={() => { acceptOffer(id); navigate('/tracking'); }}>{t('acceptOffer')} · {money(offer.price)}</Button>
        </div>
      ) : order?.providerId === id ? (
        <Button className="w-full" onClick={() => navigate('/tracking')}>{t('openOrder')}</Button>
      ) : (
        <>
          <p className="px-2 text-center text-sm text-muted">{t('noOfferYet')}</p>
          <Button className="w-full" onClick={() => navigate(open ? '/offers' : '/')}>{open ? t('offers') : t('goHome')}</Button>
        </>
      )}
    </div>
  );
}
