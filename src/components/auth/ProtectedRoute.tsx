/**
 * ProtectedRoute component.
 *
 * WHY a layout route instead of wrapping each page?
 * React Router v7 supports "layout routes" -- routes that render an element
 * and pass through to their children via <Outlet />. By using ProtectedRoute
 * as a layout route in the router config, all child routes are protected with
 * one entry in the route tree, rather than wrapping each page component.
 *
 * The redirect preserves the current URL as `returnUrl` so the user is taken
 * back to their intended page after a successful login.
 */

import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'

/**
 * A layout route that requires a valid authenticated session.
 *
 * When no session is present, redirects to /login with the current path
 * preserved as `returnUrl`. After successful login, the LoginPage reads
 * `returnUrl` and navigates back to the original destination.
 *
 * Usage in router.tsx:
 *   { element: <ProtectedRoute />, children: [ ... protected routes ... ] }
 *
 * @returns {JSX.Element} <Outlet /> when authenticated, <Navigate /> otherwise
 */
export function ProtectedRoute(): JSX.Element {
  const { isAuthenticated } = useAuth()
  // useLocation gives the current URL including pathname, search and hash.
  // We pass the full path so deep links (e.g. /customers/42) are preserved.
  const location = useLocation()

  if (!isAuthenticated) {
    // Replace adds a redirect entry to the history stack.
    // Using 'replace' (instead of the default push) means pressing the browser
    // back button after login does not loop back to /login.
    return (
      <Navigate
        to={`/login?returnUrl=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    )
  }

  // Render the matched child route via the Outlet.
  // <Outlet /> is the placeholder for the child route element in layout routes.
  return <Outlet />
}
