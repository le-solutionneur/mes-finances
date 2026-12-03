// Form controls (UI only). Inputs are controlled by the hooks that own the form state.
import type { InputHTMLAttributes, ReactNode } from 'react';
import { cx } from '@/shared/components/ui';
import { optionsWithCurrent } from '@/shared/lib/options';

const inputCls = 'min-h-[52px] w-full rounded-2xl border border-line bg-surface-2 px-4 py-2.5 text-base font-semibold focus:border-transparent focus:bg-surface focus:outline-2 focus:outline-primary';

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-bold text-muted">{label}</span>
      {children}
      {hint && <small className="text-muted">{hint}</small>}
    </label>
  );
}

// Same look as Field, but not a <label>: a label would forward taps on its text to the first chip.
export function Group({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5">
      <span className="text-[13px] font-bold text-muted">{label}</span>
      {children}
      {hint && <small className="text-muted">{hint}</small>}
    </div>
  );
}

export function TextInput({ value, onChange, className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & { value: string; onChange: (v: string) => void }) {
  return <input type="text" {...props} value={value} onChange={(e) => onChange(e.target.value)} className={cx(inputCls, className)} />;
}

export function DateInput({ value, onChange, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'type'> & { value: string; onChange: (v: string) => void }) {
  return <input type="date" {...props} value={value} onChange={(e) => e.target.value !== undefined && onChange(e.target.value)} className={inputCls} />;
}

// Keeps digits only (and an optional leading minus), 12 digits at most.
export function AmountInput({ value, onChange, allowNegative, placeholder = '0' }: { value: string; onChange: (v: string) => void; allowNegative?: boolean; placeholder?: string }) {
  return (
    <input type="text" inputMode="numeric" autoComplete="off" placeholder={placeholder} value={value} className={cx(inputCls, 'tabular')}
      onChange={(e) => {
        const neg = !!allowNegative && e.target.value.trim().startsWith('-');
        onChange((neg ? '-' : '') + e.target.value.replace(/\D/g, '').slice(0, 12));
      }} />
  );
}

// A select always shows its real value: « Choisir… » when the value is not among the options.
export function SelectInput<T extends string | number>({ value, options, onChange, label }: { value: T | '' | undefined; options: { value: T; label: string }[]; onChange: (v: string) => void; label?: string }) {
  return (
    <select aria-label={label} className={inputCls} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>
      {optionsWithCurrent(options, value).map((o) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}
    </select>
  );
}

export function ColorPicker({ colors, value, onChange }: { colors: string[]; value?: string; onChange: (c: string) => void }) {
  return (
    <div role="group" aria-label="Couleur" className="flex flex-wrap gap-2.5">
      {colors.map((c) => (
        <button key={c} type="button" aria-label={c} aria-pressed={c === value} onClick={() => onChange(c)}
          className={cx('h-9 w-9 rounded-full border-[3px]', c === value ? 'border-ink' : 'border-transparent')} style={{ background: c }} />
      ))}
    </div>
  );
}

// A filter shown as a pill; the native picker opens on tap (iPhone wheel). Inverted when a value is chosen.
export function FilterPill({ label, value = '', options, onChange }: { label: string; value?: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const current = options.find((o) => o.value === value) ?? options[0];
  const active = value !== '';
  return (
    <label className={cx('press relative inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full border pr-3 pl-4 text-[14px] font-bold transition-colors',
      active ? 'border-ink bg-ink text-bg' : 'border-line bg-surface text-ink')}>
      <span className="max-w-[160px] truncate">{current?.label ?? label}</span>
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" className="opacity-60"><path d="m7 10 5 5 5-5" /></svg>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
