// Bottom sheet, toast and confirmation dialog (UI only).
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './index';
import { IconClose } from './icons';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      if (!document.querySelector('[data-sheet]')) document.body.style.overflow = '';
    };
  }, []);
  useEffect(() => () => { setTimeout(() => { if (!document.querySelector('[data-sheet]')) document.body.style.overflow = ''; }); }, []);
  return createPortal(
    <div data-sheet className="animate-fade-in fixed inset-0 z-40 flex items-end justify-center bg-black/50 backdrop-blur-[3px]" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className="animate-slide-up max-h-[94dvh] w-full max-w-[640px] overflow-y-auto overscroll-contain rounded-t-[30px] border-t border-line bg-surface px-4 pt-1.5 pb-[calc(16px+env(safe-area-inset-bottom))]">
        <div aria-hidden="true" className="mx-auto mt-1.5 mb-1 h-[5px] w-11 rounded-full bg-line" />
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-[21px] font-bold tracking-tight">{title}</h2>
          <button type="button" aria-label="Fermer" onClick={onClose} className="press grid h-10 w-10 place-items-center rounded-full bg-surface-2"><IconClose size={18} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

interface ToastOptions { actionLabel?: string; onAction?: () => void; duration?: number; success?: boolean }
interface ConfirmOptions { title: string; message: string; confirmLabel?: string; danger?: boolean }
interface OverlayApi { toast: (message: string, options?: ToastOptions) => void; confirm: (options: ConfirmOptions) => Promise<boolean> }

const OverlayContext = createContext<OverlayApi | null>(null);

export function OverlayProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; options: ToastOptions; key: number } | null>(null);
  const [confirm, setConfirm] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const showToast = useCallback((message: string, options: ToastOptions = {}) => {
    clearTimeout(timer.current);
    setToast({ message, options, key: Date.now() });
    timer.current = setTimeout(() => setToast(null), options.duration ?? 5000);
  }, []);
  const askConfirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => setConfirm({ ...options, resolve })), []);
  const answer = (value: boolean) => { confirm?.resolve(value); setConfirm(null); };

  return (
    <OverlayContext.Provider value={{ toast: showToast, confirm: askConfirm }}>
      {children}
      {toast && (
        <div key={toast.key} role="status" className="animate-rise fixed bottom-[calc(92px+env(safe-area-inset-bottom))] left-1/2 z-60 flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-3 rounded-full border border-white/10 bg-[#141925]/95 py-2 pr-2 pl-5 font-semibold text-white shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6)] backdrop-blur-md">
          {toast.options.success && (
            <span aria-hidden="true" className="animate-pop -ml-2.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#3de0a0] text-[#03140e]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round"><path className="animate-draw" d="m5 12.5 4.5 4.5L19 7.5" /></svg>
            </span>
          )}
          <span className="whitespace-nowrap">{toast.message}</span>
          {toast.options.actionLabel && (
            <button type="button" className="min-h-9 rounded-full bg-white/10 px-3.5 font-bold text-[#6af5be]" onClick={() => { setToast(null); toast.options.onAction?.(); }}>{toast.options.actionLabel}</button>
          )}
        </div>
      )}
      {confirm && (
        <Sheet title={confirm.title} onClose={() => answer(false)}>
          <p className="mt-1 mb-3">{confirm.message}</p>
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={() => answer(false)}>Annuler</Button>
            <Button variant={confirm.danger ? 'danger' : 'primary'} className="flex-1" onClick={() => answer(true)}>{confirm.confirmLabel ?? 'Confirmer'}</Button>
          </div>
        </Sheet>
      )}
    </OverlayContext.Provider>
  );
}

export function useOverlay(): OverlayApi {
  const api = useContext(OverlayContext);
  if (!api) throw new Error('OverlayProvider manquant');
  return api;
}
