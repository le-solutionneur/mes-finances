// Presentational building blocks: no business logic, only props.
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { formatMoney } from '@/shared/lib/money';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export { cx };

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary',
  secondary: 'bg-surface-2 text-ink',
  danger: 'bg-danger text-white',
  ghost: 'bg-transparent text-primary border border-line',
};

export function Button({ variant = 'primary', block, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; block?: boolean }) {
  return (
    <button type="button" {...props}
      className={cx('inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 font-semibold disabled:opacity-50', VARIANTS[variant], block && 'w-full', className)} />
  );
}

export function IconButton({ label, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...props} className={cx('min-h-11 min-w-11 rounded-xl text-xl', className)} />;
}

export function Card({ children, className, tight }: { children: ReactNode; className?: string; tight?: boolean }) {
  return <div className={cx('mb-3.5 rounded-2xl bg-surface shadow-sm', tight ? 'py-1' : 'p-4', className)}>{children}</div>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-baseline justify-between">
      <h3 className="text-[15px] font-semibold uppercase tracking-wide text-muted">{children}</h3>
      {action}
    </div>
  );
}

export function Money({ value, signed, colored, className }: { value: number; signed?: boolean; colored?: boolean; className?: string }) {
  const text = signed && value > 0 ? `+${formatMoney(value)}` : formatMoney(value);
  return <span className={cx('tabular whitespace-nowrap', colored && value < 0 && 'text-expense', colored && value > 0 && 'text-income', className)}>{text}</span>;
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="group" className="flex gap-1 rounded-xl bg-surface-2 p-1">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={cx('min-h-10 flex-1 rounded-[9px] font-semibold', o.value === value ? 'bg-surface text-ink shadow-sm' : 'text-muted')}>{o.label}</button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({ options, value, onChange, line }: { options: { value: T; label: string }[]; value?: T; onChange: (v: T) => void; line?: boolean }) {
  return (
    <div className={cx('flex gap-2', line ? '-mx-4 overflow-x-auto px-4 [scrollbar-width:none]' : 'flex-wrap')}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={cx('inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[15px]',
            o.value === value ? 'border-primary bg-primary-soft font-semibold text-primary-strong' : 'border-line bg-surface')}>{o.label}</button>
      ))}
    </div>
  );
}

export type Level = 'ok' | 'warn' | 'over';
export function ProgressBar({ ratio, level = 'ok', marker }: { ratio: number; level?: Level; marker?: number }) {
  const color = level === 'over' ? 'bg-danger' : level === 'warn' ? 'bg-warn' : 'bg-ok';
  return (
    <div className="relative h-2.5 rounded-full bg-surface-2">
      <div className={cx('h-full max-w-full rounded-full', color)} style={{ width: `${Math.min(100, Math.round(ratio * 100))}%` }} />
      {marker !== undefined && marker > 0 && marker < 1 && (
        <div className="absolute -top-[3px] h-4 w-0.5 rounded bg-ink opacity-55" style={{ left: `${Math.round(marker * 100)}%` }} title="Part du mois écoulée" />
      )}
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'ok' | 'warn' | 'danger' }) {
  const tones = { neutral: 'bg-surface-2 text-muted', ok: 'bg-ok-soft text-ok', warn: 'bg-warn-soft text-warn', danger: 'bg-danger-soft text-danger' };
  return <span className={cx('inline-block rounded-full px-2 py-0.5 text-xs font-bold', tones[tone])}>{children}</span>;
}

export function Banner({ children, tone = 'info', icon }: { children: ReactNode; tone?: 'info' | 'warn' | 'danger'; icon?: string }) {
  const tones = { info: 'bg-primary-soft', warn: 'bg-warn-soft', danger: 'bg-danger-soft' };
  return (
    <div className={cx('mb-3.5 flex items-center gap-2.5 rounded-2xl px-3.5 py-3 text-sm', tones[tone])}>
      {icon && <span aria-hidden="true">{icon}</span>}
      <div className="flex-1">{children}</div>
    </div>
  );
}

export function EmptyState({ emoji, children, action }: { emoji: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="px-3 py-7 text-center text-muted">
      <span aria-hidden="true" className="mb-2 block text-4xl">{emoji}</span>
      <div>{children}</div>
      {action && <div className="mt-3.5">{action}</div>}
    </div>
  );
}

export function ErrorText({ message }: { message?: string | null }) {
  if (!message) return null;
  return <div role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{message}</div>;
}

// A row of a list; interactive when onClick is given.
export function ListRow({ emoji, title, sub, end, onClick, accent, dim }: {
  emoji?: ReactNode; title: ReactNode; sub?: ReactNode; end?: ReactNode; onClick?: () => void; accent?: string; dim?: boolean;
}) {
  const body = (
    <>
      {emoji !== undefined && (
        <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-xl"
          style={accent ? { boxShadow: `inset 0 -3px 0 ${accent}` } : undefined}>{emoji}</span>
      )}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate font-semibold">{title}</span>
        {sub && <span className="block truncate text-[13px] text-muted">{sub}</span>}
      </span>
      {end && <span className="shrink-0 text-right">{end}</span>}
    </>
  );
  const cls = cx('flex min-h-14 w-full items-center gap-3 border-b border-line px-4 py-2 last:border-b-0', dim && 'opacity-60');
  return onClick ? <button type="button" className={cls} onClick={onClick}>{body}</button> : <div className={cls}>{body}</div>;
}

const KEYS = ['1', '2', '3', 'back', '4', '5', '6', 'submit', '7', '8', '9', '0', '000'] as const;

// On-screen keypad; « Valider » is a tall key in the fourth column so the whole entry fits on a phone.
export function Keypad({ onPress, onSubmit, submitLabel = 'Valider' }: { onPress: (key: string) => void; onSubmit?: () => void; submitLabel?: string }) {
  if (!onSubmit) {
    return (
      <div className="grid grid-cols-3 gap-2">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'back'].map((k) => (
          <button key={k} type="button" aria-label={k === 'back' ? 'Effacer' : k} onClick={() => onPress(k)}
            className="tabular min-h-13 rounded-xl bg-surface-2 text-[22px] font-semibold active:bg-line">{k === 'back' ? '⌫' : k}</button>
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-4 gap-2">
      {KEYS.map((k) => k === 'submit'
        ? <button key={k} type="button" onClick={onSubmit} className="row-span-3 rounded-xl bg-primary font-semibold text-on-primary active:bg-primary-strong">{submitLabel}</button>
        : <button key={k} type="button" aria-label={k === 'back' ? 'Effacer' : k} onClick={() => onPress(k)}
            className={cx('tabular min-h-12 rounded-xl bg-surface-2 text-[22px] font-semibold active:bg-line', k === '0' && 'col-span-2')}>{k === 'back' ? '⌫' : k}</button>)}
    </div>
  );
}

export function AmountDisplay({ amount, suffix = 'FCFA' }: { amount: string; suffix?: string }) {
  const n = Number(amount || 0);
  return (
    <div aria-live="polite" className={cx('tabular pt-0.5 text-center text-4xl font-bold tracking-tight', !amount && 'text-muted')}>
      {formatMoney(n).replace(/ FCFA$/, '')}<span className="ml-1.5 text-lg font-semibold text-muted">{suffix}</span>
    </div>
  );
}
