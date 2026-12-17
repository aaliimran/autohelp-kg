import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck, Wrench } from 'lucide-react';
import { Logo } from '../components/Layout';
import { Button, card, cx, field } from '../components/ui';
import { backend } from '../lib/backend';
import { SERVICES } from '../lib/data';
import { useStore } from '../lib/store';
import type { ServiceId } from '../lib/types';
import type { Lang } from '../i18n';

export default function Auth() {
  const { t, lang, setLang, setUser } = useStore();
  const navigate = useNavigate();
  const [role, setRole] = useState<'client' | 'provider'>('client');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [car, setCar] = useState('');
  const [services, setServices] = useState<ServiceId[]>(['fuel', 'battery']);
  const [code, setCode] = useState('');
  const [error, setError] = useState<'nameError' | 'phoneError' | 'codeError' | 'carError' | 'servicesError' | null>(null);
  const [busy, setBusy] = useState(false);

  const toggleService = (id: ServiceId) => {
    setServices((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const enter = (userName: string, userPhone: string, userRole: 'client' | 'provider', userCar?: string, userServices?: ServiceId[]) => {
    setUser({
      name: userName,
      phone: userPhone,
      role: userRole,
      car: userCar || (userRole === 'provider' ? 'Toyota Probox · 01 KG 555 HELP' : 'Toyota Camry · 01 KG 777 ABC'),
      services: userRole === 'provider' ? (userServices ?? ['fuel', 'battery', 'tire']) : undefined,
    });
    navigate(userRole === 'provider' ? '/dashboard' : '/', { replace: true });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const fullPhone = `+996 ${phone}`;
    if (step === 'phone') {
      if (mode === 'register' && !name.trim()) return setError('nameError');
      if (phone.replace(/\D/g, '').length !== 9) return setError('phoneError');
      if (mode === 'register' && role === 'provider') {
        if (!car.trim()) return setError('carError');
        if (!services.length) return setError('servicesError');
      }
      setError(null);
      setBusy(true);
      try {
        await backend.requestCode(fullPhone);
        setStep('code');
      } catch {
        setError('phoneError');
      } finally {
        setBusy(false);
      }
    } else {
      if (code.length !== 4) return setError('codeError');
      setError(null);
      setBusy(true);
      try {
        await backend.verifyCode(fullPhone, code);
      } catch {
        setBusy(false);
        return setError('codeError');
      }
      const defaultName = role === 'provider' ? 'Бакыт (Помощник)' : 'Айбек';
      enter(mode === 'register' ? name.trim() : defaultName, fullPhone, role, car.trim(), services);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-4 py-8">
      <div className="flex items-center justify-between">
        <Logo />
        <div className="flex gap-1">
          {(['ru', 'ky', 'en'] as Lang[]).map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={cx('rounded-full px-3 py-1.5 text-xs font-bold uppercase', lang === l ? 'bg-raised text-accent' : 'text-muted')}>{l}</button>
          ))}
        </div>
      </div>

      <div>
        <div className="relative mb-4 h-24 overflow-hidden rounded-3xl bg-card">
          <div className="absolute inset-x-0 bottom-5 border-t-4 border-dashed border-line" />
          {role === 'client' ? (
            <Truck className="absolute bottom-6 left-1/2 size-14 -translate-x-1/2 text-accent" strokeWidth={1.5} />
          ) : (
            <Wrench className="absolute bottom-6 left-1/2 size-14 -translate-x-1/2 text-accent" strokeWidth={1.5} />
          )}
        </div>
        <h1 className="text-2xl font-extrabold leading-tight tracking-tight">{t('authLead')}</h1>
      </div>

      {/* Отдельная ячейка выбора: Клиент или Исполнитель (Помощник) */}
      <div className="grid grid-cols-2 gap-2 rounded-3xl border border-line bg-card p-1.5">
        <button
          type="button"
          onClick={() => { setRole('client'); setStep('phone'); setError(null); }}
          className={cx('rounded-2xl py-3 text-sm font-extrabold transition', role === 'client' ? 'bg-accent text-ink shadow' : 'text-muted hover:text-fg')}
        >
          {t('roleClient')}
        </button>
        <button
          type="button"
          onClick={() => { setRole('provider'); setMode('register'); setStep('phone'); setError(null); }}
          className={cx('rounded-2xl py-3 text-sm font-extrabold transition', role === 'provider' ? 'bg-accent text-ink shadow' : 'text-muted hover:text-fg')}
        >
          {t('roleProvider')}
        </button>
      </div>

      <form onSubmit={submit} noValidate className={cx(card, 'space-y-3 p-5')}>
        <div className="grid grid-cols-2 rounded-2xl bg-bg p-1">
          {(['login', 'register'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setStep('phone'); setError(null); }}
              className={cx('rounded-xl py-2.5 text-sm font-bold transition', mode === m ? 'bg-raised' : 'text-muted')}>{t(m)}</button>
          ))}
        </div>

        {step === 'phone' ? (
          <>
            {mode === 'register' && (
              <input className={field} placeholder={t('name')} aria-label={t('name')} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            )}

            <label className="flex items-center gap-2 rounded-2xl border border-line bg-raised px-4 focus-within:border-accent">
              <span className="font-bold text-muted">+996</span>
              <input className="min-w-0 flex-1 bg-transparent py-3 outline-none" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="700 123 456" aria-label={t('phone')}
                value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 9).replace(/(\d{3})(?=\d)/g, '$1 '))} />
            </label>

            {mode === 'register' && role === 'provider' && (
              <div className="space-y-3 pt-1">
                <input
                  className={field}
                  placeholder={t('providerCar')}
                  aria-label={t('providerCar')}
                  value={car}
                  onChange={(e) => setCar(e.target.value)}
                />
                <div>
                  <p className="mb-2 text-xs font-bold text-muted">{t('providerServices')}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {SERVICES.map(({ id }) => {
                      const active = services.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleService(id)}
                          className={cx(
                            'rounded-full border px-3 py-1.5 text-xs font-bold transition',
                            active ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-raised text-muted',
                          )}
                        >
                          {t(`s_${id}`)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <input autoFocus className={cx(field, 'text-center tracking-[.6em]')} inputMode="numeric" autoComplete="one-time-code" placeholder="••••" aria-label={t('code')}
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))} />
            <p className="text-sm text-muted">{t('demoCode')}</p>
          </>
        )}

        {error && <p role="alert" className="text-sm text-danger">{t(error)}</p>}
        <Button type="submit" className="w-full" loading={busy}>{step === 'phone' ? t('getCode') : t('confirm')}</Button>
      </form>

      <div className="grid gap-2">
        <Button variant="secondary" onClick={() => enter('Айбек', '+996 700 123 456', 'client')}>{t('demoLogin')}</Button>
        <Button variant="ghost" onClick={() => enter('Бакыт (Помощник)', '+996 555 987 654', 'provider')}>{t('demoProviderLogin')}</Button>
      </div>
    </div>
  );
}
