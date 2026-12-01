// Bottom sheet, toast and confirmation dialog (UI only).
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './index';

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
    <div data-sheet className="animate-fade-in fixed inset-0 z-40 flex items-end justify-center bg-black/45" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className="animate-slide-up max-h-[94dvh] w-full max-w-[640px] overflow-y-auto overscroll-contain rounded-t-[20px] bg-surface px-4 pt-1.5 pb-[calc(16px+env(safe-area-inset-bottom))]">
        <div aria-hidden="true" className="mx-auto mt-1 mb-1.5 h-[5px] w-10 rounded bg-line" />
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" aria-label="Fermer" onClick={onClose} className="min-h-11 min-w-11 rounded-xl text-xl">✕</button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

interface ToastOptions { actionLabel?: string; onAction?: () => void; duration?: number }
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
        <div key={toast.key} role="status" className="animate-fade-in fixed bottom-[calc(82px+env(safe-area-inset-bottom))] left-1/2 z-60 flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-3 rounded-xl bg-[#1f262d] py-2.5 pr-3 pl-4 text-white shadow-lg">
          <span>{toast.message}</span>
          {toast.options.actionLabel && (
            <button type="button" className="min-h-9 font-bold text-[#7fe3d6]" onClick={() => { setToast(null); toast.options.onAction?.(); }}>{toast.options.actionLabel}</button>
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
