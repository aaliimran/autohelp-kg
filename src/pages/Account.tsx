import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, ChevronRight, ClipboardList, ExternalLink, FileText, Globe, Heart, LayoutDashboard, LogOut, Palette, Send, Settings as Cog, ShieldCheck, Star } from 'lucide-react';
import { Avatar, Button, card, ConfirmButton, cx, EmptyState, field, IconButton, PageHeader, Rating } from '../components/ui';
import { PLACES, providerById, serviceById, SUPPORT_URL } from '../lib/data';
import { estimateTrip } from '../lib/geo';
import { useStore } from '../lib/store';
import type { Key, Lang } from '../i18n';
import type { Theme } from '../lib/store';

const Wrap = ({ children }: { children: ReactNode }) => <div className="mx-auto max-w-xl space-y-3">{children}</div>;

export function Profile() {
  const { t, money, user, updateProfile, history, favorites, logout } = useStore();
  const [form, setForm] = useState(user!);
  const [saved, setSaved] = useState(false);
  const done = history.filter((o) => o.status === 'completed');
  const stats = [
    { label: t('history'), value: done.length },
    { label: t('spent'), value: money(done.reduce((sum, o) => sum + (o.agreed ?? 0), 0)) },
    { label: t('favorites'), value: favorites.length },
  ];
  const isProvider = user!.role === 'provider';
  const links = [
    ...(isProvider ? [] : [
      { to: '/history', icon: ClipboardList, label: t('history') },
      { to: '/favorites', icon: Heart, label: t('favorites') },
    ]),
    { to: '/dashboard', icon: LayoutDashboard, label: t('dashboard') },
    { to: '/settings', icon: Cog, label: t('settings') },
  ];
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    updateProfile(form);
    setSaved(true);
  };
  const edit = (patch: Partial<typeof form>) => { setForm({ ...form, ...patch }); setSaved(false); };

  return (
    <Wrap>
      <PageHeader title={t('profile')} to="/" />
      <div className={cx(card, 'flex items-center gap-4 p-5')}>
        <div className="grid size-16 shrink-0 place-items-center rounded-full bg-accent text-2xl font-extrabold text-ink">{user!.name[0]?.toUpperCase()}</div>
        <div className="min-w-0"><h2 className="truncate text-xl font-extrabold">{user!.name}</h2><p className="text-muted">{user!.phone}</p></div>
      </div>
      {!isProvider && (
        <div className="grid grid-cols-3 gap-2">
          {stats.map((s) => <div key={s.label} className={cx(card, 'p-3 text-center')}><div className="font-extrabold tabular-nums">{s.value}</div><div className="text-xs text-muted">{s.label}</div></div>)}
        </div>
      )}
      <form onSubmit={save} className={cx(card, 'space-y-3 p-4')}>
        <label className="block text-sm font-bold text-muted">{t('name')}<input className={cx(field, 'mt-1')} value={form.name} onChange={(e) => edit({ name: e.target.value })} /></label>
        <label className="block text-sm font-bold text-muted">{t('myCar')}<input className={cx(field, 'mt-1')} value={form.car} onChange={(e) => edit({ car: e.target.value })} /></label>
        <Button type="submit" variant="secondary" className="w-full">{saved ? t('saved') : t('save')}</Button>
      </form>
      <nav className={cx(card, 'divide-y divide-line px-4')}>
        {links.map(({ to, icon: Icon, label }) => (
          <Link key={to} to={to} className="flex items-center gap-3 py-4 font-bold"><Icon className="size-5 text-accent" />{label}<ChevronRight className="ml-auto size-5 text-muted" /></Link>
        ))}
        <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 py-4 font-bold">
          <Send className="size-5 text-accent" />
          <span className="min-w-0"><span className="block">{t('support')}</span><span className="block text-sm font-semibold text-muted">{t('supportHint')}</span></span>
          <ExternalLink className="ml-auto size-5 text-muted" />
        </a>
      </nav>
      <Button variant="danger" className="w-full" onClick={logout}><LogOut className="size-5" />{t('logout')}</Button>
    </Wrap>
  );
}

export function History() {
  const { t, money, lang, history } = useStore();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'all' | 'completed' | 'cancelled'>('all');
  const list = history.filter((o) => filter === 'all' || o.status === filter);
  const locale = { ru: 'ru-RU', en: 'en-GB', ky: 'ru-RU' }[lang];

  return (
    <Wrap>
      <PageHeader title={t('history')} to="/" />
      <div className="flex gap-2">
        {(['all', 'completed', 'cancelled'] as const).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={cx('rounded-full border px-4 py-2 text-sm font-bold', filter === f ? 'border-accent bg-accent text-ink' : 'border-line text-muted')}>
            {t(f === 'all' ? 'all' : `st_${f}`)}
          </button>
        ))}
      </div>
      {!list.length && <EmptyState icon={ClipboardList} title={t('noHistory')} text={t('noHistoryText')} action={<Button onClick={() => navigate('/')}>{t('goHome')}</Button>} />}
      {list.map((o) => {
        const Icon = serviceById(o.service)!.icon;
        const provider = o.providerId ? providerById(o.providerId) : undefined;
        return (
          <article key={o.id} className={cx(card, 'animate-rise p-4')}>
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-raised text-accent"><Icon className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <h3 className="font-extrabold">{t(`s_${o.service}`)}</h3>
                <p className="text-sm text-muted">{o.pickup.name} · {new Date(o.date).toLocaleDateString(locale, { day: 'numeric', month: 'long' })}</p>
                {provider && <p className="truncate text-sm text-muted">{provider.name}</p>}
              </div>
              <div className="text-right">
                <div className="whitespace-nowrap font-extrabold">{money(o.agreed ?? o.price)}</div>
                {o.rating && <div className="inline-flex items-center gap-1 text-sm"><Star className="size-3.5 fill-accent text-accent" />{o.rating}</div>}
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className={cx('rounded-full px-3 py-1 text-xs font-bold', o.status === 'completed' ? 'bg-accent/10 text-accent' : 'bg-raised text-muted')}>{t(`st_${o.status}`)}</span>
              <Button variant="secondary" className="!min-h-10 text-sm" onClick={() => navigate(`/request/${o.service}`)}>{t('repeat')}</Button>
            </div>
          </article>
        );
      })}
    </Wrap>
  );
}

export function Favorites() {
  const { t, favorites, toggleFavorite, pickup } = useStore();
  const navigate = useNavigate();
  return (
    <Wrap>
      <PageHeader title={t('favorites')} to="/" />
      {!favorites.length && <EmptyState icon={Heart} title={t('noFav')} text={t('noFavText')} action={<Button onClick={() => navigate('/')}>{t('goHome')}</Button>} />}
      {favorites.map((id) => {
        const p = providerById(id)!;
        return (
          <article key={id} className={cx(card, 'animate-rise flex items-center gap-3 p-4')}>
            <Link to={`/provider/${id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar provider={p} />
              <span className="min-w-0"><span className="block truncate font-extrabold">{p.name}</span><span className="block text-sm text-muted"><Rating value={p.rating} /> · {estimateTrip(p, pickup ?? PLACES[0]).distance} {t('km')}</span></span>
            </Link>
            <IconButton label={t('removeFav')} onClick={() => toggleFavorite(id)}><Heart className="size-5 fill-accent text-accent" /></IconButton>
          </article>
        );
      })}
    </Wrap>
  );
}

export function Settings() {
  const { t, lang, setLang, theme, setTheme, notifications, setNotifications, history, clearHistory, logout } = useStore();
  const languages: [Lang, string][] = [['ru', 'Русский'], ['ky', 'Кыргызча'], ['en', 'English']];
  const themes: [Theme, Key][] = [['system', 'themeSystem'], ['dark', 'themeDark'], ['light', 'themeLight']];
  return (
    <Wrap>
      <PageHeader title={t('settings')} to="/profile" />
      <div className={cx(card, 'p-4')}>
        <h2 className="mb-3 flex items-center gap-2 font-extrabold"><Globe className="size-5 text-accent" />{t('language')}</h2>
        <div className="grid grid-cols-3 gap-2">
          {languages.map(([code, label]) => <Button key={code} variant={lang === code ? 'primary' : 'secondary'} aria-pressed={lang === code} className="!px-2 text-sm" onClick={() => setLang(code)}>{label}</Button>)}
        </div>
      </div>
      <div className={cx(card, 'p-4')}>
        <h2 className="mb-3 flex items-center gap-2 font-extrabold"><Palette className="size-5 text-accent" />{t('theme')}</h2>
        <div className="grid grid-cols-3 gap-2">
          {themes.map(([code, key]) => <Button key={code} variant={theme === code ? 'primary' : 'secondary'} aria-pressed={theme === code} className="!px-2 text-sm" onClick={() => setTheme(code)}>{t(key)}</Button>)}
        </div>
      </div>
      <button type="button" role="switch" aria-checked={notifications} onClick={() => setNotifications(!notifications)} className={cx(card, 'flex w-full items-center gap-3 p-4 text-left font-bold')}>
        <Bell className="size-5 text-accent" /><span className="flex-1">{t('notifications')}</span>
        <span className={cx('flex h-7 w-12 rounded-full p-1 transition', notifications ? 'bg-accent' : 'bg-line')}><span className={cx('size-5 rounded-full bg-white shadow transition', notifications && 'translate-x-5')} /></span>
      </button>
      <nav aria-label={`${t('terms')}, ${t('privacy')}`} className={cx(card, 'divide-y divide-line px-4')}>
        <Link to="/terms" className="flex items-center gap-3 py-4 font-bold"><FileText className="size-5 text-accent" />{t('terms')}<ChevronRight className="ml-auto size-5 text-muted" /></Link>
        <Link to="/privacy" className="flex items-center gap-3 py-4 font-bold"><ShieldCheck className="size-5 text-accent" />{t('privacy')}<ChevronRight className="ml-auto size-5 text-muted" /></Link>
      </nav>
      {history.length > 0 && <ConfirmButton className="w-full" label={t('clearHistory')} confirmLabel={t('confirm') + '?'} onConfirm={clearHistory} />}
      <Button variant="ghost" className="w-full" onClick={logout}><LogOut className="size-5" />{t('logout')}</Button>
    </Wrap>
  );
}
