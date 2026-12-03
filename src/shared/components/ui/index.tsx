// Presentational building blocks: no business logic, only props.
import { useRef, useState, type ButtonHTMLAttributes, type PointerEvent, type ReactNode } from 'react';
import { formatMoney } from '@/shared/lib/money';
import { MASK } from '@/shared/lib/privacy';
import { useHiddenAmounts, useMoneyFormat } from '@/shared/hooks/usePrivacy';
import { IconDelete } from './icons';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export { cx };

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-cta',
  secondary: 'bg-surface-2 text-ink',
  danger: 'bg-danger text-white',
  ghost: 'bg-transparent text-ink border border-line',
};

export function Button({ variant = 'primary', block, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; block?: boolean }) {
  return (
    <button type="button" {...props}
      className={cx('press inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-5 font-bold tracking-tight disabled:opacity-50', VARIANTS[variant], block && 'w-full', className)} />
  );
}

export function IconButton({ label, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...props} className={cx('press grid min-h-11 min-w-11 place-items-center rounded-2xl text-xl', className)} />;
}

export function Card({ children, className, tight }: { children: ReactNode; className?: string; tight?: boolean }) {
  return <div className={cx('shadow-card mb-3.5 rounded-[24px] border border-line bg-surface', tight ? 'py-1.5' : 'p-[18px]', className)}>{children}</div>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-2">
      <h3 className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted">{children}</h3>
      {action}
    </div>
  );
}

export function Money({ value, signed, colored, className }: { value: number; signed?: boolean; colored?: boolean; className?: string }) {
  const { hidden, money } = useMoneyFormat();
  const text = signed && value > 0 && !hidden ? `+${money(value)}` : money(value);
  return <span className={cx('tabular whitespace-nowrap', colored && value < 0 && 'text-expense', colored && value > 0 && 'text-income', className)}>{text}</span>;
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="group" className="flex gap-1 rounded-full bg-surface-2 p-1">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={cx('min-h-10 flex-1 rounded-full text-[15px] font-bold transition-colors', o.value === value ? 'bg-ink text-bg' : 'text-muted')}>{o.label}</button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({ options, value, onChange, line }: { options: { value: T; label: string }[]; value?: T; onChange: (v: T) => void; line?: boolean }) {
  return (
    <div className={cx('flex gap-2', line ? '-mx-4 overflow-x-auto px-4 [scrollbar-width:none]' : 'flex-wrap')}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={cx('press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[15px] font-semibold transition-colors',
            o.value === value ? 'border-ink bg-ink text-bg' : 'border-line bg-surface text-ink')}>{o.label}</button>
      ))}
    </div>
  );
}

export type Level = 'ok' | 'warn' | 'over';
export function ProgressBar({ ratio, level = 'ok', marker }: { ratio: number; level?: Level; marker?: number }) {
  const color = level === 'over' ? 'bg-danger' : level === 'warn' ? 'bg-warn' : 'bg-ok';
  return (
    <div className="relative h-2 rounded-full bg-surface-2">
      <div className={cx('h-full max-w-full rounded-full', color)} style={{ width: `${Math.min(100, Math.round(ratio * 100))}%` }} />
      {marker !== undefined && marker > 0 && marker < 1 && (
        <div className="absolute -top-1 h-4 w-[3px] rounded-full bg-ink opacity-60" style={{ left: `${Math.round(marker * 100)}%` }} title="Part du mois écoulée" />
      )}
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'ok' | 'warn' | 'danger' }) {
  const tones = { neutral: 'bg-surface-2 text-muted', ok: 'bg-ok-soft text-ok', warn: 'bg-warn-soft text-warn', danger: 'bg-danger-soft text-danger' };
  return <span className={cx('inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide', tones[tone])}>{children}</span>;
}

export function Banner({ children, tone = 'info', icon }: { children: ReactNode; tone?: 'info' | 'warn' | 'danger'; icon?: string }) {
  const tones = { info: 'bg-primary-soft', warn: 'bg-warn-soft', danger: 'bg-danger-soft' };
  return (
    <div className={cx('mb-3.5 flex items-center gap-3 rounded-[20px] px-4 py-3.5 text-sm', tones[tone])}>
      {icon && <span aria-hidden="true">{icon}</span>}
      <div className="flex-1">{children}</div>
    </div>
  );
}

// Empty screens: the emoji sits on a small stack of cards (the app's black card behind).
export function EmptyState({ emoji, children, action }: { emoji: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="px-3 py-7 text-center text-muted">
      <div aria-hidden="true" className="relative mx-auto mb-4 h-[104px] w-[150px]">
        <span className="absolute top-5 left-1 h-[66px] w-[100px] -rotate-[10deg] rounded-[18px] border border-line bg-surface-2" />
        <span className="absolute top-2 right-1 h-[66px] w-[100px] rotate-[9deg] overflow-hidden rounded-[18px]"><span className="hero-card block h-full w-full rounded-[18px]" /></span>
        <span className="absolute top-1/2 left-1/2 grid h-[62px] w-[62px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[20px] border border-line bg-surface text-[30px] shadow-[0_12px_26px_-14px_rgba(10,13,21,0.55)]">{emoji}</span>
        <span className="absolute top-0 left-[26px] h-2 w-2 rounded-full bg-primary opacity-70" />
        <span className="absolute right-[18px] bottom-1 h-1.5 w-1.5 rounded-full bg-series-1 opacity-60" />
      </div>
      <div className="mx-auto max-w-[280px] font-semibold">{children}</div>
      {action && <div className="mt-3.5">{action}</div>}
    </div>
  );
}

export function ErrorText({ message }: { message?: string | null }) {
  if (!message) return null;
  return <div role="alert" className="rounded-2xl bg-danger-soft px-3.5 py-2.5 text-sm font-semibold text-danger">{message}</div>;
}

// A row of a list; interactive when onClick is given.
export function ListRow({ emoji, title, sub, end, onClick, accent, dim }: {
  emoji?: ReactNode; title: ReactNode; sub?: ReactNode; end?: ReactNode; onClick?: () => void; accent?: string; dim?: boolean;
}) {
  const body = (
    <>
      {emoji !== undefined && (
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-[15px] bg-surface-2 text-xl"
          style={accent ? { background: `color-mix(in srgb, ${accent} 22%, var(--surface-2))` } : undefined}>{emoji}</span>
      )}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate font-bold tracking-tight">{title}</span>
        {sub && <span className="block truncate text-[13px] text-muted">{sub}</span>}
      </span>
      {end && <span className="shrink-0 text-right font-semibold">{end}</span>}
    </>
  );
  const cls = cx('flex min-h-[60px] w-full items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0', dim && 'opacity-60');
  return onClick ? <button type="button" className={cls} onClick={onClick}>{body}</button> : <div className={cls}>{body}</div>;
}

const KEYS = ['1', '2', '3', 'back', '4', '5', '6', 'submit', '7', '8', '9', '0', '000'] as const;
const keyCls = 'press tabular grid place-items-center rounded-[18px] bg-surface-2 font-display text-[24px] font-semibold active:bg-line';
const keyLabel = (k: string) => (k === 'back' ? <IconDelete size={24} /> : k);

// On-screen keypad; « Valider » is a tall key in the fourth column so the whole entry fits on a phone.
export function Keypad({ onPress, onSubmit, submitLabel = 'Valider' }: { onPress: (key: string) => void; onSubmit?: () => void; submitLabel?: string }) {
  if (!onSubmit) {
    return (
      <div className="grid grid-cols-3 gap-2">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'back'].map((k) => (
          <button key={k} type="button" aria-label={k === 'back' ? 'Effacer' : k} onClick={() => onPress(k)} className={cx(keyCls, 'min-h-14')}>{keyLabel(k)}</button>
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-4 gap-2">
      {KEYS.map((k) => k === 'submit'
        ? <button key={k} type="button" onClick={onSubmit} className="press bg-cta row-span-3 rounded-[18px] text-[17px] font-extrabold tracking-tight">{submitLabel}</button>
        : <button key={k} type="button" aria-label={k === 'back' ? 'Effacer' : k} onClick={() => onPress(k)}
            className={cx(keyCls, 'min-h-[52px]', k === '0' && 'col-span-2')}>{keyLabel(k)}</button>)}
    </div>
  );
}

// Big amount with a small currency, for heroes and the keypad display (`reveal`: never masked, e.g. while typing).
export function BigAmount({ value, className, suffix = 'FCFA', reveal }: { value: number; className?: string; suffix?: string; reveal?: boolean }) {
  const [hidden] = useHiddenAmounts();
  return (
    <span className={cx('tabular font-display font-bold tracking-[-0.03em] whitespace-nowrap', className)}>
      {hidden && !reveal ? MASK : formatMoney(value).replace(/\s*FCFA$/u, '')}<span className="ml-1.5 text-[0.4em] font-semibold tracking-normal opacity-60">{suffix}</span>
    </span>
  );
}

export function AmountDisplay({ amount, suffix = 'FCFA' }: { amount: string; suffix?: string }) {
  return (
    <div aria-live="polite" className={cx('py-1 text-center text-[46px] leading-none', !amount && 'text-muted')}>
      <BigAmount reveal value={Number(amount || 0)} suffix={suffix} />
    </div>
  );
}

export interface SwipeAction { label: string; icon: ReactNode; tone: 'neutral' | 'danger'; onAction: () => void }

// A row that slides left to show actions (iPhone style). Vertical scrolling is left to the page;
// a tap on an open row closes it instead of opening the row.
export function SwipeRow({ actions, children }: { actions: SwipeAction[]; children: ReactNode }) {
  const width = actions.length * 78;
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; y: number; base: number; locked: boolean | null } | null>(null);
  const moved = useRef(false);
  const down = (e: PointerEvent) => { drag.current = { x: e.clientX, y: e.clientY, base: x, locked: null }; moved.current = false; };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (d.locked === null) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { d.locked = true; setDragging(true); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); }
      else if (Math.abs(dy) > 8) d.locked = false;
    }
    if (d.locked) { moved.current = true; setX(Math.max(-width - 24, Math.min(0, d.base + dx))); }
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (d?.locked) setX((v) => (v < -width / 2 ? -width : 0));
  };
  return (
    <div className="relative overflow-hidden border-b border-line last:border-b-0">
      <div className="absolute inset-y-0 right-0 flex" style={{ width }} aria-hidden={x === 0}>
        {actions.map((a) => (
          <button key={a.label} type="button" tabIndex={x === 0 ? -1 : 0} onClick={() => { setX(0); a.onAction(); }}
            className={cx('flex flex-1 flex-col items-center justify-center gap-1 text-[12px] font-bold', a.tone === 'danger' ? 'bg-[#d23a52] text-white' : 'bg-ink text-bg')}>
            {a.icon}{a.label}
          </button>
        ))}
      </div>
      <div className={cx('relative bg-surface [touch-action:pan-y] [&>*]:border-b-0', !dragging && 'transition-transform duration-200 ease-out')}
        style={{ transform: `translateX(${x}px)` }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onClickCapture={(e) => {
          if (!moved.current && x === 0) return;
          e.stopPropagation();
          e.preventDefault();
          if (!moved.current) setX(0);
          moved.current = false;
        }}>
        {children}
      </div>
    </div>
  );
}
