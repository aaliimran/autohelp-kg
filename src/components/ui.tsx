import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Copy, LoaderCircle, Minus, Plus, Star, X, type LucideIcon } from 'lucide-react';
import { useStore } from '../lib/store';
import type { Provider } from '../lib/types';

export const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export const card = 'rounded-3xl bg-card border border-white/5 shadow-lg shadow-black/25';
export const field = 'w-full rounded-2xl bg-raised border border-line px-4 py-3 text-white placeholder:text-muted/70 outline-none focus:border-accent transition-colors';

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; loading?: boolean };

export function Button({ variant = 'primary', loading, className, children, disabled, type = 'button', ...rest }: BtnProps) {
  const variants = {
    primary: 'bg-accent text-ink hover:brightness-110',
    secondary: 'bg-raised text-white border border-line hover:border-muted/50',
    ghost: 'text-muted hover:text-white',
    danger: 'bg-danger/15 text-danger border border-danger/30 hover:bg-danger/25',
  };
  return (
    <button type={type} disabled={disabled || loading}
      className={cx('inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 font-bold transition active:scale-[.98] disabled:opacity-50', variants[variant], className)} {...rest}>
      {loading && <LoaderCircle className="size-5 animate-spin" />}
      {children}
    </button>
  );
}

export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label}
      className={cx('grid size-11 shrink-0 place-items-center rounded-2xl border border-line bg-card transition hover:border-muted/50 active:scale-95', className)} {...rest}>
      {children}
    </button>
  );
}

export function PageHeader({ title, right, to, back = true }: { title: string; right?: ReactNode; to?: string; back?: boolean }) {
  const navigate = useNavigate();
  const { t } = useStore();
  return (
    <header className="mb-5 flex items-center gap-3">
      {back && <IconButton label={t('back')} onClick={() => (to ? navigate(to) : navigate(-1))}><ArrowLeft className="size-5" /></IconButton>}
      <h1 className="min-w-0 flex-1 truncate text-xl font-extrabold tracking-tight">{title}</h1>
      {right}
    </header>
  );
}

export function Avatar({ provider, size = 'size-14' }: { provider: Provider; size?: string }) {
  const initials = provider.name.replace(/\(.*\)/, '').trim().split(' ').map((w) => w[0]).slice(0, 2).join('');
  return (
    <div role="img" aria-label={provider.name} className={cx('relative shrink-0 overflow-hidden rounded-full', size)}
      style={{ background: `linear-gradient(145deg, hsl(${provider.hue} 45% 42%), hsl(${provider.hue + 40} 40% 18%))` }}>
      <svg viewBox="0 0 64 64" className="h-full w-full">
        <circle cx="32" cy="25" r="12" fill="rgba(255,255,255,.14)" />
        <path d="M8 64c2-16 12-23 24-23s22 7 24 23z" fill="rgba(255,255,255,.14)" />
        <text x="32" y="39" textAnchor="middle" fontSize="20" fontWeight="800" fill="#fff">{initials}</text>
      </svg>
    </div>
  );
}

export function Rating({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1 font-bold tabular-nums">
      <Star className="size-4 fill-accent text-accent" />{value}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  return (
    <div className={cx(card, 'animate-rise flex flex-col items-center gap-2 px-6 py-10 text-center')}>
      <div className="mb-2 grid size-16 place-items-center rounded-full bg-raised"><Icon className="size-7 text-muted" /></div>
      <h2 className="text-lg font-extrabold">{title}</h2>
      <p className="max-w-xs text-sm text-muted">{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-shimmer rounded-xl bg-raised', className)} />;
}

export function PriceStepper({ value, onChange, step = 50, label }: { value: number; onChange: (n: number) => void; step?: number; label: string }) {
  const { t } = useStore();
  return (
    <div className="flex items-center gap-3">
      <IconButton label={`−${step}`} onClick={() => onChange(Math.max(0, value - step))}><Minus className="size-5" /></IconButton>
      <label className="flex min-w-0 flex-1 items-baseline justify-center gap-2 rounded-2xl border border-line bg-raised py-2 focus-within:border-accent">
        <input aria-label={label} type="number" inputMode="numeric" value={value || ''} placeholder="0"
          onChange={(e) => onChange(Math.min(100000, Math.max(0, Math.round(Number(e.target.value)))))}
          className="w-28 min-w-0 bg-transparent text-right text-3xl font-extrabold tabular-nums outline-none" style={{ fontSize: 30 }} />
        <span className="font-bold text-muted">{t('kgs')}</span>
      </label>
      <IconButton label={`+${step}`} onClick={() => onChange(Math.min(100000, value + step))}><Plus className="size-5" /></IconButton>
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const { t } = useStore();
  const [done, setDone] = useState(false);
  return (
    <IconButton label={done ? t('copied') : t('copy')} onClick={() => {
      navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => {});
    }}>
      {done ? <Check className="size-5 text-accent" /> : <Copy className="size-5" />}
    </IconButton>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useStore();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="animate-sheet w-full max-w-md rounded-t-3xl border border-line bg-card p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">{title}</h2>
          <IconButton label={t('close')} onClick={onClose}><X className="size-5" /></IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Two-tap confirmation for destructive actions. */
export function ConfirmButton({ label, confirmLabel, onConfirm, className }: { label: string; confirmLabel: string; onConfirm: () => void; className?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(timer);
  }, [armed]);
  return <Button variant="danger" className={className} onClick={() => (armed ? onConfirm() : setArmed(true))}>{armed ? confirmLabel : label}</Button>;
}
