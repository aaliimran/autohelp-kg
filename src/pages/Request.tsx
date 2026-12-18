import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Camera, ClipboardList, Flag, MapPin, Search, Trash2 } from 'lucide-react';
import PlaceField from '../components/PlaceField';
import { Button, card, cx, EmptyState, field, PageHeader, PriceStepper } from '../components/ui';
import { isServiceId, PLACES, serviceById } from '../lib/data';
import { isSameSpot } from '../lib/places';
import { useStore } from '../lib/store';
import type { Place, ServiceId } from '../lib/types';

export default function Request() {
  const { service = '' } = useParams();
  return isServiceId(service) ? <Form key={service} id={service} /> : <Navigate to="/" replace />;
}

function Form({ id }: { id: ServiceId }) {
  const { t, money, pickup, setPickup, order, createOrder } = useStore();
  const navigate = useNavigate();
  const { icon: Icon, base } = serviceById(id)!;
  const [params] = useSearchParams();
  // The "won't start" quick button opens this form with the problem already described.
  const [description, setDescription] = useState(() => (params.get('issue') === 'noStart' ? t('issueNoStart') : ''));
  const [photo, setPhoto] = useState<string>();
  const [photoError, setPhotoError] = useState(false);
  const [price, setPrice] = useState<number>(base);
  const here = pickup ?? PLACES[0];
  const [dest, setDest] = useState<Place>(() => PLACES.find((p) => p.id === 'vefa' && p.id !== here.id) ?? PLACES.find((p) => p.id !== here.id)!);
  const [destError, setDestError] = useState(false);
  const [error, setError] = useState(false);
  const [sending, setSending] = useState(false);
  // A place found by address search or GPS is not one of the landmarks, but it must still be selectable here.
  const pickupOptions = PLACES.some((p) => p.id === here.id) ? PLACES : [here, ...PLACES];

  const onPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) return setPhotoError(true);
    setPhotoError(false);
    const reader = new FileReader();
    reader.onload = () => setPhoto(String(reader.result));
    reader.readAsDataURL(file);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    if (price < 100) return setError(true);
    if (id === 'tow' && isSameSpot(dest, here)) return setDestError(true);
    setSending(true);
    createOrder({ service: id, pickup: here, destination: id === 'tow' ? dest : undefined, description, photo, price })
      .then(() => navigate('/offers'))
      .catch(() => setSending(false));
  };

  if (order && order.status !== 'completed' && !sending) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title={t(`s_${id}`)} to="/" />
        <EmptyState icon={ClipboardList} title={t('hasActive')} text={t(`st_${order.status}`)}
          action={<Button onClick={() => navigate(order.status === 'searching' ? '/offers' : '/tracking')}>{t('openOrder')}</Button>} />
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-xl space-y-4">
      <PageHeader title={t('newRequest')} to="/" />
      <div className={cx(card, 'flex items-center gap-4 p-4')}>
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-accent text-ink"><Icon className="size-7" /></span>
        <div><h2 className="text-lg font-extrabold">{t(`s_${id}`)}</h2><p className="text-sm text-muted">{t(`d_${id}`)}</p></div>
      </div>

      <div className={cx(card, 'space-y-3 p-4')}>
        <label className="block">
          <span className="mb-2 flex items-center gap-2 text-sm font-bold text-muted"><MapPin className="size-4 text-accent" />{t('pickup')}</span>
          <select className={field} value={here.id} onChange={(e) => setPickup(pickupOptions.find((p) => p.id === e.target.value)!)}>
            {pickupOptions.map((p) => <option key={p.id} value={p.id}>{p.address ? `${p.name}, ${p.address}` : p.name}</option>)}
          </select>
        </label>
        {id === 'tow' && (
          <div>
            <span className="mb-2 flex items-center gap-2 text-sm font-bold text-muted"><Flag className="size-4" />{t('dest')}</span>
            <PlaceField className="z-20" value={dest} onSelect={(p) => { setDest(p); setDestError(false); }} near={here} ariaLabel={t('dest')} />
            {destError && <p role="alert" className="mt-2 text-sm text-danger">{t('destSame')}</p>}
          </div>
        )}
      </div>

      <div className={cx(card, 'space-y-3 p-4')}>
        <label className="block">
          <span className="mb-2 block text-sm font-bold text-muted">{t('problem')}</span>
          <textarea className={cx(field, 'min-h-24 resize-y')} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('problemPh')} />
        </label>
        <span className="block text-sm font-bold text-muted">{t('photo')}</span>
        {photo ? (
          <div className="relative">
            <img src={photo} alt={t('photo')} className="h-44 w-full rounded-2xl object-cover" />
            <Button variant="secondary" className="!absolute bottom-2 right-2" onClick={() => setPhoto(undefined)}><Trash2 className="size-5" />{t('removePhoto')}</Button>
          </div>
        ) : (
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line py-5 font-bold text-muted transition focus-within:border-accent hover:border-accent hover:text-fg">
            <Camera className="size-5" />{t('addPhoto')}
            <input type="file" accept="image/*" className="sr-only" onChange={onPhoto} />
          </label>
        )}
        {photoError && <p role="alert" className="text-sm text-danger">{t('photoError')}</p>}
      </div>

      <div className={cx(card, 'space-y-3 p-4')}>
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-extrabold">{t('yourPrice')}</h3>
          <span className="text-sm text-muted">{t('recommended')}: {money(base)}</span>
        </div>
        <PriceStepper value={price} onChange={(n) => { setPrice(n); setError(false); }} label={t('yourPrice')} />
        <p className="text-sm text-muted">{t('priceHint')}</p>
        {error && <p role="alert" className="text-sm text-danger">{t('priceError')}</p>}
        {id === 'fuel' && <p className="text-sm text-muted">{t('fuelNote')}</p>}
      </div>

      <Button type="submit" loading={sending} className="!min-h-15 w-full text-lg shadow-lg shadow-accent/20">
        {!sending && <Search className="size-5" />}{sending ? t('sending') : t('find')}
      </Button>
    </form>
  );
}
