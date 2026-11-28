/**
 * useHasRole hook -- imperative RBAC role check.
 *
 * WHY a hook instead of reading the store directly?
 * This hook is the single place where the role comparison logic lives.
 * The comparison is case-insensitive (the JWT carries uppercase names like
 * 'ADMIN', but callers might pass 'admin' by mistake). Centralising the
 * comparison prevents subtle bugs and makes the behaviour easy to change.
 *
 * WHY not just check `auth.roles.includes(role)`?
 * Direct array membership is case-sensitive. The hook adds the toUpperCase()
 * normalisation that every caller would otherwise need to remember.
 *
 * Usage:
 *   const isAdmin = useHasRole('ADMIN')  // -> true when user holds ADMIN role
 *
 * For declarative rendering, use the <HasRole role="ADMIN"> component instead.
 * For non-React contexts, use `useAuthStore.getState().roles.includes('ADMIN')`.
 */

import { useAuthStore } from '@/stores/auth.store'

/**
 * Returns true when the currently authenticated user holds the given role.
 *
 * The comparison is case-insensitive; 'ADMIN' and 'admin' are equivalent.
 * Returns false when the user is not authenticated.
 *
 * @param role - Role name to check (e.g. 'ADMIN', 'USER')
 * @returns {boolean} True when the user holds the role
 */
export function useHasRole(role: string): boolean {
  // Using a selector here means the component only re-renders when the roles
  // array changes (login, logout, or role assignment), not on every auth update.
  const roles = useAuthStore((state) => state.roles)
  // Case-insensitive comparison to be forgiving about callers passing 'admin'
  // vs 'ADMIN'. The JWT always has uppercase, but the UI code should not break
  // if a component passes lowercase.
  return roles.some((r) => r.toUpperCase() === role.toUpperCase())
}
