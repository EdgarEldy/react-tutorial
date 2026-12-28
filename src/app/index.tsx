/**
 * Root application component.
 *
 * WHY a separate App component in src/app/index.tsx?
 * The entry point (src/main.tsx) is responsible only for mounting the React
 * tree to the DOM. This file is the root of the React component tree:
 * it configures all providers.
 * Separating entry point from root component makes the root component testable
 * in isolation without needing a real DOM element.
 *
 * Provider hierarchy (innermost to outermost is last-to-first in the JSX):
 * 1. QueryClientProvider -- makes the TanStack Query cache available to all hooks
 * 2. RouterProvider     -- gives all components access to the router context
 * 3. Toaster            -- mounts the toast notification portal
 *
 * Session restore happens earlier, when src/stores/auth.store.ts creates the store.
 */

import { QueryClientProvider } from '@tanstack/react-query'
import { Suspense, useEffect } from 'react'
import { Toaster } from 'react-hot-toast'
import { RouterProvider } from 'react-router-dom'
import { queryClient } from '@/lib/queryClient'
import { getCurrentUser } from '@/features/auth/api/auth.service'
import { useAuthStore } from '@/stores/auth.store'
import { router } from './router'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

/**
 * Root component: mounts the providers around the router.
 *
 * @returns Fully configured application tree
 */
export function App(): JSX.Element {
  useEffect(() => {
    const { token, setCurrentUser } = useAuthStore.getState()
    if (!token) return
    // the token carries the rights, the profile still has to be fetched after a reload
    getCurrentUser()
      .then((user) => {
        // ignore a late answer when the session changed in the meantime
        if (useAuthStore.getState().token === token) setCurrentUser(user)
      })
      // a 401 is handled by the interceptor, other failures leave the profile empty
      .catch(() => undefined)
  }, [])

  return (
    // QueryClientProvider makes `queryClient` available to every useQuery and
    // useMutation hook in the tree via React Context.
    <QueryClientProvider client={queryClient}>
      {/*
        Suspense is required when using React.lazy() for code splitting.
        It renders the fallback while a lazy-loaded component chunk is being
        downloaded. Without it, React throws an error when it encounters a
        Suspense boundary with no Suspense wrapper.
      */}
      <Suspense fallback={<LoadingSpinner label="Loading page..." />}>
        {/* RouterProvider renders the matched route and all its layout wrappers */}
        <RouterProvider router={router} />
      </Suspense>

      {/*
        Toaster renders the toast notification container.
        It must be outside RouterProvider so it is not unmounted on navigation.
        position="top-right" matches the design mockup.
      */}
      <Toaster
        position="top-right"
        toastOptions={{
          // Default toast duration: 4 seconds
          duration: 4000,
          style: {
            borderRadius: '8px',
            fontSize: '14px',
          },
        }}
      />
    </QueryClientProvider>
  )
}
