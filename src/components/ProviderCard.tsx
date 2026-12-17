import { Link, useNavigate } from 'react-router-dom';
import { Clock, MapPin, MessageCircle } from 'lucide-react';
import { useStore } from '../lib/store';
import type { Offer, Provider } from '../lib/types';
import { Avatar, Button, card, cx, Rating } from './ui';

export default function ProviderCard({ provider, offer, best }: { provider: Provider; offer: Offer; best?: boolean }) {
  const { t, money, acceptOffer } = useStore();
  const navigate = useNavigate();
  return (
    <article data-testid={`offer-${provider.id}`} className={cx(card, 'animate-rise p-4', best && '!border-accent/60')}>
      <Link to={`/provider/${provider.id}`} className="flex items-center gap-3">
        <Avatar provider={provider} />
        <div className="min-w-0 flex-1">
          <h3 className="font-extrabold leading-snug">{provider.name}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <Rating value={provider.rating} />
            <span className="inline-flex items-center gap-1"><MapPin className="size-4" />{offer.distance} {t('km')}</span>
          </div>
        </div>
        <div className="text-right">
          <div className="whitespace-nowrap text-xl font-extrabold tabular-nums text-accent">{money(offer.price)}</div>
          <div className="mt-1 inline-flex items-center gap-1 text-sm text-muted"><Clock className="size-4" />{offer.eta} {t('min')}</div>
        </div>
      </Link>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => navigate(`/chat/${provider.id}`)}><MessageCircle className="size-5" />{t('chat')}</Button>
        <Button onClick={() => { acceptOffer(provider.id); navigate('/tracking'); }}>{t('accept')}</Button>
      </div>
    </article>
  );
}
