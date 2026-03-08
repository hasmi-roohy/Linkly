'use client'
import { QueryClientProvider } from '@tanstack/react-query'
import { TRPCProvider, trpcClient } from '@/trpc/client'
import { getQueryClient } from '@/trpc/query-client'

export function Providers({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient()

  return (
    <QueryClientProvider client={queryClient}>
      <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
        {children}
      </TRPCProvider>
    </QueryClientProvider>
  )
}