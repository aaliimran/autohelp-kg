import { useEffect, useState } from 'react';
import { Inbox, MapPin, Power, RefreshCw } from 'lucide-react';
import { Button, card, cx, EmptyState, PageHeader, PriceStepper, Rating, Skeleton } from '../components/ui';
import { ME_PROVIDER, PLACES } from '../lib/data';
import { estimateTrip } from '../lib/geo';
import { useStore } from '../lib/store';
import type { ServiceId } from '../lib/types';

interface Req { id: string; client: string; service: ServiceId; place: number; price: number; distance: number }
const MOCK: Req[] = [
  { id: 'r1', client: 'Жылдыз', service: 'battery', place: 5, price: 600, distance: 1.8 },
  { id: 'r2', client: 'Бакыт', service: 'tow', place: 2, price: 1400, distance: 3.1 },
  { id: 'r3', client: 'Алина', service: 'tire', place: 7, price: 800, distance: 4.6 },
];

export default function Dashboard() {
  const { t, money, user, order, addOffer } = useStore();
  const [online, setOnline] = useState(true);
  const [list, setList] = useState(MOCK);
  const [loading, setLoading] = useState(false);
  const [waiting, setWaiting] = useState<{ req: Req; price: number } | null>(null);
  const [job, setJob] = useState<{ req: Req; price: number; stage: number } | null>(null);
  const [declined, setDeclined] = useState(false);
  const [earned, setEarned] = useState({ sum: 3200, count: 3 });

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => { setList(MOCK); setLoading(false); }, 900);
    return () => clearTimeout(timer);
  }, [loading]);

  // Mock customer: accepts offers up to 25% above their price.
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => {
      if (waiting.price <= waiting.req.price * 1.25) setJob({ ...waiting, stage: 0 });
      else setDeclined(true);
      setList((l) => l.filter((r) => r.id !== waiting.req.id));
      setWaiting(null);
    }, 2500);
    return () => clearTimeout(timer);
  }, [waiting]);

  const own = order?.status === 'searching' ? order : null;
  const sentOwn = own?.offers.find((o) => o.providerId === 'me');
  const advance = () => {
    if (!job) return;
    if (job.stage < 2) return setJob({ ...job, stage: job.stage + 1 });
    setEarned((e) => ({ sum: e.sum + job.price, count: e.count + 1 }));
    setJob(null);
  };

  return (
    <div className="mx-auto max-w-xl space-y-3">
      <PageHeader title={t('dashboard')} to="/" back={user?.role !== 'provider'} />
      {user && (
        <div className={cx(card, 'space-y-3 p-4')}>
          <div className="min-w-0">
            <p className="truncate font-extrabold">{user.name}</p>
            <p className="truncate text-sm text-muted">{user.car}</p>
          </div>
          {user.services && user.services.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {user.services.map((s) => (
                <span key={s} className="rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-bold text-accent">
                  {t(`s_${s}`)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <button type="button" role="switch" aria-checked={online} onClick={() => setOnline(!online)}
        className={cx('flex w-full items-center gap-3 rounded-3xl border p-4 font-extrabold transition', online ? 'border-accent bg-accent/10 text-accent' : 'border-line bg-card text-muted')}>
        <Power className="size-6" />{online ? t('online') : t('offline')}
      </button>
      <div className="grid grid-cols-3 gap-2">
        {[[t('todayEarn'), money(earned.sum)], [t('completedOrders'), earned.count], [t('rating'), <Rating key="r" value={4.9} />]].map(([label, value], i) => (
          <div key={i} className={cx(card, 'p-3 text-center')}><div className="font-extrabold tabular-nums">{value}</div><div className="text-xs text-muted">{label}</div></div>
        ))}
      </div>

      {job && (
        <div className={cx(card, 'animate-rise !border-accent/60 p-4')}>
          <p className="text-sm font-bold text-accent">{t('job')}</p>
          <h3 className="text-lg font-extrabold">{job.req.client} · {t(`s_${job.req.service}`)}</h3>
          <p className="mb-3 text-sm text-muted">{PLACES[job.req.place].name}, {PLACES[job.req.place].address} · {money(job.price)}</p>
          <Button className="w-full" onClick={advance}>{t((['j0', 'j1', 'j2'] as const)[job.stage])}</Button>
        </div>
      )}
      {declined && <p role="status" className="rounded-2xl bg-raised p-3 text-center text-sm">{t('declined')}</p>}

      {!online ? (
        <EmptyState icon={Power} title={t('offline')} text={t('offlineText')} />
      ) : (
        <>
          <div className="flex items-center justify-between pt-2">
            <h2 className="font-extrabold">{t('incoming')}</h2>
            <Button variant="ghost" className="!min-h-10 !px-2 text-sm" onClick={() => setLoading(true)}><RefreshCw className="size-4" />{t('refresh')}</Button>
          </div>
          {own && (
            <Request title={`${t('yourRequest')} · ${t(`s_${own.service}`)}`} address={`${own.pickup.name}, ${own.pickup.address}`} price={own.price} distance={estimateTrip(ME_PROVIDER, own.pickup).distance}
              sent={sentOwn?.price}
              onSend={(price) => addOffer(own.id, { providerId: 'me', price, ...estimateTrip(ME_PROVIDER, own.pickup) }, t('msgDashOffer', { price }))} />
          )}
          {loading ? [0, 1].map((i) => <Skeleton key={i} className="h-40 !rounded-3xl" />) : list.map((r) => (
            <Request key={r.id} title={`${r.client} · ${t(`s_${r.service}`)}`} address={`${PLACES[r.place].name}, ${PLACES[r.place].address}`} price={r.price} distance={r.distance}
              busy={!!job || (!!waiting && waiting.req.id !== r.id)} waiting={waiting?.req.id === r.id}
              onSend={(price) => { setDeclined(false); setWaiting({ req: r, price }); }} onSkip={() => setList((l) => l.filter((x) => x.id !== r.id))} />
          ))}
          {!loading && !list.length && !own && <EmptyState icon={Inbox} title={t('noIncoming')} text={t('noIncomingText')} action={<Button onClick={() => setLoading(true)}>{t('refresh')}</Button>} />}
        </>
      )}
    </div>
  );
}

function Request({ title, address, price, distance, sent, busy, waiting, onSend, onSkip }: {
  title: string; address: string; price: number; distance: number; sent?: number; busy?: boolean; waiting?: boolean;
  onSend: (price: number) => void; onSkip?: () => void;
}) {
  const { t, money } = useStore();
  const [mine, setMine] = useState(price);
  return (
    <article className={cx(card, 'animate-rise space-y-3 p-4')}>
      <div>
        <h3 className="font-extrabold">{title}</h3>
        <p className="flex items-center gap-1 text-sm text-muted"><MapPin className="size-4 shrink-0" />{address} · {distance} {t('km')}</p>
        <p className="mt-1 text-sm text-muted">{t('clientPrice')}: <b className="text-accent">{money(price)}</b></p>
      </div>
      {sent !== undefined ? (
        <p role="status" className="rounded-2xl bg-accent/10 p-3 text-center font-bold text-accent">{t('offerSent')}: {money(sent)}</p>
      ) : (
        <>
          <PriceStepper value={mine} onChange={setMine} label={t('yourPrice')} />
          <div className={cx('grid gap-2', onSkip && 'grid-cols-[auto_1fr]')}>
            {onSkip && <Button variant="secondary" disabled={waiting} onClick={onSkip}>{t('skip')}</Button>}
            <Button loading={waiting} disabled={busy || mine < 100} onClick={() => onSend(mine)}>{waiting ? t('waiting') : t('sendOffer')}</Button>
          </div>
        </>
      )}
    </article>
  );
}
