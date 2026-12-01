import { QueryClient } from '@tanstack/react-query';

// All data is local (IndexedDB): reads and writes must never wait for the network.
// TanStack Query's default 'online' mode pauses mutations while the phone is offline.
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { networkMode: 'always', refetchOnWindowFocus: false },
      mutations: { networkMode: 'always' },
    },
  });
}
