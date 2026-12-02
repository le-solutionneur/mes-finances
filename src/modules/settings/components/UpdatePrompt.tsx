import { useRegisterSW } from 'virtual:pwa-register/react';

// « Mise à jour disponible — Recharger » when a new version of the app has been downloaded.
export function UpdatePrompt() {
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div role="status" className="animate-rise fixed top-[max(12px,env(safe-area-inset-top))] left-1/2 z-60 flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-3 rounded-full border border-white/10 bg-[#141925]/95 py-2 pr-2 pl-5 font-semibold text-white shadow-[0_16px_40px_-12px_rgba(0,0,0,0.6)] backdrop-blur-md">
      <span>Mise à jour disponible.</span>
      <button type="button" className="min-h-9 rounded-full bg-white/10 px-3.5 font-bold text-[#6af5be]" onClick={() => updateServiceWorker(true)}>Recharger</button>
      <button type="button" aria-label="Plus tard" className="min-h-9 px-1" onClick={() => setNeedRefresh(false)}>✕</button>
    </div>
  );
}
