/**
 * Root application component.
 *
 * WHY a separate App component in src/app/index.tsx?
 * The entry point (src/main.tsx) is responsible only for mounting the React
 * tree to the DOM. This file is the root of the React component tree:
 * it configures all providers and starts the session restore on mount.
 * Separating entry point from root component makes the root component testable
 * in isolation without needing a real DOM element.
 *
 * Provider hierarchy (innermost to outermost is last-to-first in the JSX):
 * 1. QueryClientProvider -- makes the TanStack Query cache available to all hooks
 * 2. RouterProvider     -- gives all components access to the router context
 * 3. Toaster            -- mounts the toast notification portal
 *
 * Session restore:
 * On every page load, useEffect reads the JWT from localStorage. If the token
 * exists and is still valid, it calls setToken() to rebuild the Zustand store.
 * It then calls GET /auth/me to load the user profile. If the token is expired
 * or the /auth/me call fails, clearToken() wipes the session so the user is
 * treated as logged out.
 *
 * NOTE: auth.service.ts (feature/auth branch) is the eventual caller of
 * GET /auth/me. For now the restore checks only token validity without the
 * profile call, which will be completed in the auth branch.
 */

import { QueryClientProvider } from '@tanstack/react-query'
import { Suspense, useEffect } from 'react'
import { Toaster } from 'react-hot-toast'
import { RouterProvider } from 'react-router-dom'
import { queryClient } from '@/lib/queryClient'
import { decodeJwt, isTokenValid } from '@/lib/jwt'
import { useAuthStore } from '@/stores/auth.store'
import { getCurrentUser } from '@/features/auth/api/auth.service'
import { toast } from '@/lib/toast'
import type { AppError } from '@/types/api'
import { router } from './router'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

/**
 * Root React component.
 *
 * Mounts all providers and initiates session restore on first render.
 * This is the component rendered by src/main.tsx.
 *
 * @returns {JSX.Element} Fully-configured application tree
 */
// ---------------------------------------------------------------------------
// Global mutation onError handler.
// Mutations that fail with FORBIDDEN, SERVER, or NETWORK errors would
// otherwise go unhandled: individual dialogs only handle VALIDATION,
// CONFLICT, and BUSINESS_RULE inline. Setting this once here means every
// useMutation in every feature automatically gets a toast for those three
// kinds without any per-feature boilerplate.
//
// CONFLICT and BUSINESS_RULE are intentionally excluded: they carry backend
// messages that dialogs must display inline to keep the form open and
// give the user a chance to correct the problem.
// UNAUTHENTICATED is handled by the Axios interceptor (clear session +
// redirect), so it never reaches TanStack Query's onError.
queryClient.setDefaultOptions({
  mutations: {
    onError: (error) => {
      // The Axios interceptor re-throws AppError, not AxiosError; casting via
      // unknown is required because Error and AppError share no common fields.
      // This is safe as long as all network calls go through api/publicApi.
      const appErr = error as unknown as AppError
      if (appErr.kind === 'FORBIDDEN') {
        toast.error(appErr.message)
      } else if (appErr.kind === 'SERVER' || appErr.kind === 'NETWORK') {
        toast.error(appErr.message)
      }
      // CONFLICT and BUSINESS_RULE are handled inline in dialogs.
    },
  },
})

export function App(): JSX.Element {
  const { setToken, clearToken, setCurrentUser } = useAuthStore()

  useEffect(() => {
    // Attempt to restore the session from a previously stored JWT.
    // This runs once on mount (empty dependency array).
    const stored = localStorage.getItem('token')

    if (!stored) return

    const claims = decodeJwt(stored)

    if (!claims || !isTokenValid(claims)) {
      // Token is missing, malformed or expired: clear any stale state.
      clearToken()
      return
    }

    // Token is valid: rebuild the Zustand store from it.
    setToken(stored)

    // Load the user profile from GET /auth/me so the Shell and ProfilePage
    // can display the username without waiting for a navigation.
    // The call is fire-and-forget: a failure here just means the profile
    // won't be populated until the next login (the JWT is still valid).
    getCurrentUser()
      .then((user) => {
        setCurrentUser(user)
      })
      .catch(() => {
        // If /auth/me fails (e.g. 401 from a blacklisted token), clear the
        // session so the user is redirected to /login on their next navigation.
        clearToken()
      })
  }, [setToken, clearToken, setCurrentUser])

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
