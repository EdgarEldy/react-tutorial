/**
 * RoleRoute component.
 *
 * WHY a separate component from ProtectedRoute?
 * ProtectedRoute checks only authentication (is there a session?).
 * RoleRoute checks authorisation (does the session have a specific role?).
 * Separating them makes the intent of each guard explicit in the route tree.
 *
 * RoleRoute is always nested inside ProtectedRoute so it only runs when
 * authentication is already confirmed. A user without the required role sees
 * a 403 Forbidden state rather than a login redirect.
 */

import { Navigate, Outlet } from 'react-router-dom'
import { useHasRole } from '@/hooks/useHasRole'

/** Props for RoleRoute. */
interface RoleRouteProps {
  /** The role name required to access the child routes, e.g. 'ADMIN'. */
  role: string
}

/**
 * A layout route that requires the authenticated user to hold a specific role.
 *
 * Renders the child routes when the user has the role, or navigates to '/'
 * (home) when they do not. This prevents non-admin users from accessing
 * administration routes even if they know the URL.
 *
 * Usage in router.tsx (always nested inside ProtectedRoute):
 *   { element: <RoleRoute role="ADMIN" />, children: [ ... admin routes ... ] }
 *
 * @param props.role - Required role name (case-insensitive)
 * @returns {JSX.Element} <Outlet /> when authorised, <Navigate /> otherwise
 */
export function RoleRoute({ role }: RoleRouteProps): JSX.Element {
  const hasRole = useHasRole(role)

  if (!hasRole) {
    // Redirect to home. The user is authenticated but not authorised; a 403
    // redirect to home is safer than showing an empty page.
    return <Navigate to="/" replace />
  }

  return <Outlet />
}
