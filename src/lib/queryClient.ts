/**
 * TanStack Query client configuration.
 *
 * WHY a singleton QueryClient?
 * QueryClient holds the in-memory cache for all server state. A single
 * instance means every useQuery/useMutation across the entire app reads from
 * and writes to the same cache. Creating a new instance per component would
 * give every component its own isolated cache -- no sharing and no cross-
 * component cache invalidation.
 *
 * This module exports the singleton. src/app/index.tsx wraps the React tree
 * with <QueryClientProvider client={queryClient}> to make it available via
 * context to every hook.
 */

import { QueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import { useAuthStore } from '@/stores/auth.store'
import type { AppError } from '@/types/api'

/**
 * Global TanStack Query client.
 *
 * Default configuration decisions:
 * - `staleTime: 60_000` -- cache is considered fresh for 60 s, so navigating
 *   back to a list page does not trigger an unnecessary refetch within that
 *   window. Individual queries can override this per their own staleTime.
 * - `retry: 1` -- retry once on transient errors. Failing fast on 4xx avoids
 *   wasting time retrying client-side mistakes (validation, auth, not-found).
 * - `throwOnError` on queries -- propagates errors to the nearest React error
 *   boundary if the component does not handle the error state explicitly.
 *
 * The global mutation onError is wired in src/app/index.tsx after toast.ts is
 * in place, so toast notifications are available at that point.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data is considered fresh for 1 minute. After that, the next access
      // triggers a background refetch while stale data is shown immediately
      // ("stale-while-revalidate" pattern).
      staleTime: 60_000,
      // Retry failed queries once before exposing the error state to the UI.
      retry: 1,
    },
    mutations: {
      // declared here because setDefaultOptions() would replace the query defaults above
      onError: (error) => {
        // the Axios interceptors reject with AppError, not with a plain Error
        const { kind, message } = error as unknown as AppError
        // other kinds are shown inline by the page or dialog that owns the form
        if (kind === 'FORBIDDEN' || kind === 'SERVER' || kind === 'NETWORK') toast.error(message)
      },
    },
  },
})

// cached data belongs to the session that fetched it, so drop it when that token goes away
useAuthStore.subscribe((state, previous) => {
  if (previous.token && state.token !== previous.token) queryClient.clear()
})
