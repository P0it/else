import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

export function makeQueryClient() {
   return new QueryClient({
      defaultOptions: {
         queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 2_000 },
         mutations: { retry: 0 },
      },
   });
}

export function QueryProvider({ children, client }: { children: ReactNode; client?: QueryClient }) {
   const [qc] = useState(() => client ?? makeQueryClient());
   return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}
