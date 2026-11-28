/**
 * useAuth hook -- access the authentication store.
 *
 * WHY a hook wrapper instead of using useAuthStore directly in components?
 * The hook wrapper decouples components from the specific Zustand store
 * implementation. If the auth mechanism changes (e.g. from Zustand to React
 * Context), only this file changes -- every component import stays the same.
 *
 * It also improves readability: `useAuth()` is self-documenting; `useAuthStore()`
 * requires knowing that the auth slice lives in a Zustand store.
 *
 * Usage: import in any component that needs to read auth state or call
 * setToken/clearToken. For imperative checks (not in React components), use
 * `useAuthStore.getState()` from the store directly.
 */

import { useAuthStore } from '@/stores/auth.store'
import type { AuthState } from '@/stores/auth.store'

/**
 * Returns the full authentication state and actions.
 *
 * Re-renders only when the returned slice changes (Zustand selector behaviour).
 * The entire store is returned here because every part of the auth state is
 * commonly needed together. For performance-sensitive components that only
 * need e.g. `isAuthenticated`, use a selector:
 *   `const isAuthenticated = useAuthStore((s) => s.isAuthenticated)`
 *
 * @returns {AuthState} Full Zustand auth store slice
 */
export function useAuth(): AuthState {
  // Subscribing to the full state means this hook triggers a re-render on
  // any store change. For the auth state this is acceptable because auth
  // changes are infrequent (login/logout only).
  return useAuthStore()
}
