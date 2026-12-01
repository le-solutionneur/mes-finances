import { useRegisterSW } from 'virtual:pwa-register/react';

// « Mise à jour disponible — Recharger » when a new version of the app has been downloaded.
export function UpdatePrompt() {
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div role="status" className="fixed bottom-[calc(82px+env(safe-area-inset-bottom))] left-1/2 z-60 flex -translate-x-1/2 items-center gap-3 rounded-xl bg-[#1f262d] py-2.5 pr-3 pl-4 text-white shadow-lg">
      <span>Mise à jour disponible.</span>
      <button type="button" className="min-h-9 font-bold text-[#7fe3d6]" onClick={() => updateServiceWorker(true)}>Recharger</button>
      <button type="button" aria-label="Plus tard" className="min-h-9 px-1" onClick={() => setNeedRefresh(false)}>✕</button>
    </div>
  );
}
