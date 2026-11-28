/**
 * NotFound page -- rendered for all unmatched routes.
 *
 * WHY a dedicated component instead of inline JSX in the router?
 * A dedicated component is importable, testable and can be used both as the
 * catch-all route (`path: '*'`) and as a programmatic render inside pages
 * when a specific resource is not found (e.g. loading an order that was
 * deleted).
 */

import { Home } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

/**
 * Full-page 404 state.
 *
 * The router renders this component for the `path: '*'` catch-all route so
 * any URL that does not match a defined route shows a user-friendly message
 * instead of a blank screen.
 *
 * @returns {JSX.Element} 404 state with home navigation button
 */
export function NotFound(): JSX.Element {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <span className="text-6xl font-bold text-muted-foreground">404</span>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-muted-foreground max-w-sm">
        The page you are looking for does not exist or has been moved.
      </p>
      <Button asChild variant="default">
        <Link to="/">
          <Home className="h-4 w-4" />
          Go home
        </Link>
      </Button>
    </div>
  )
}
