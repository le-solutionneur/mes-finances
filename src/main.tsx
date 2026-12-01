import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { createQueryClient } from './shared/lib/queryClient';
import { createHashHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';
import './index.css';

const queryClient = createQueryClient();
// Hash history: deep links work on any static host (GitHub Pages) and offline.
const router = createRouter({ routeTree, history: createHashHistory(), defaultPreload: 'intent' });

// Development only: lets the browser checks reach the cache.
if (import.meta.env.DEV) (window as unknown as { __qc: QueryClient }).__qc = queryClient;

declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
