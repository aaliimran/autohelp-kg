import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MessageCircle, Send } from 'lucide-react';
import { Avatar, Button, card, cx, EmptyState, field, PageHeader, PriceStepper, Rating } from '../components/ui';
import { providerById } from '../lib/data';
import { useStore } from '../lib/store';

export default function Chat() {
  const { id = '' } = useParams();
  const { t, money, order, chats, typing, sendMessage, acceptOffer } = useStore();
  const navigate = useNavigate();
  const provider = providerById(id);
  const offer = order?.offers.find((o) => o.providerId === id);
  const messages = chats[id] ?? [];
  const [text, setText] = useState('');
  const [price, setPrice] = useState(() => (offer ? Math.max(100, Math.round((offer.price * 0.9) / 50) * 50) : 0));
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (messages.length > 1 || typing) end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [messages.length, typing]);

  if (!provider || !offer || order?.status !== 'searching') {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title={t('chat')} to="/" />
        <EmptyState icon={MessageCircle} title={t('noChat')} text={t('noOrderText')} action={<Button onClick={() => navigate('/')}>{t('goHome')}</Button>} />
      </div>
    );
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    // A bare number ("1100" or "1100 сом") is treated as a price proposal.
    const match = value.match(/^(\d{3,6})\s*(сом|kgs)?$/i);
    sendMessage(id, value, match ? Number(match[1]) : undefined);
    setText('');
  };

  return (
    <div className="mx-auto flex max-w-xl flex-col">
      <PageHeader title={t('chat')} to="/offers" />
      <div className={cx(card, 'sticky top-[env(safe-area-inset-top,0px)] z-10 flex items-center gap-3 p-3')}>
        <Link to={`/provider/${id}`}><Avatar provider={provider} size="size-12" /></Link>
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold">{provider.name}</p>
          <p className="text-sm text-muted"><Rating value={provider.rating} /> · {offer.eta} {t('min')}</p>
        </div>
        <Button onClick={() => { acceptOffer(id); navigate('/tracking'); }} className="!flex-col !gap-0 !px-4">
          <span className="text-xs">{t('accept')}</span><span data-testid="chat-price" className="whitespace-nowrap tabular-nums">{money(offer.price)}</span>
        </Button>
      </div>

      <div className="min-h-56 space-y-2 py-4" aria-live="polite">
        {messages.map((m, i) => (
          <div key={i} className={cx('animate-rise w-fit max-w-[82%] whitespace-pre-wrap break-words rounded-3xl px-4 py-2.5', m.from === 'me' ? 'ml-auto rounded-br-md bg-accent font-semibold text-ink' : 'rounded-bl-md bg-card')}>{m.text}</div>
        ))}
        {typing === id && <p className="animate-shimmer text-sm text-muted">{provider.name.split(' ')[0]} {t('typing')}</p>}
        <div ref={end} />
      </div>

      <div className={cx(card, 'space-y-3 p-3')}>
        <PriceStepper value={price} onChange={setPrice} label={t('offerPrice')} />
        <Button className="w-full" variant="secondary" disabled={price < 100 || typing === id} onClick={() => sendMessage(id, t('msgPropose', { price }), price)}>
          {t('offerPrice')}: {money(price)}
        </Button>
        <form onSubmit={submit} className="flex gap-2">
          <input className={cx(field, 'min-w-0')} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('message')} aria-label={t('message')} maxLength={300} />
          <Button type="submit" aria-label={t('send')} disabled={!text.trim() || typing === id} className="!px-4"><Send className="size-5" /></Button>
        </form>
      </div>
    </div>
  );
}
