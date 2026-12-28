import { isRouteErrorResponse, useRouteError } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { NotFound } from '@/components/layout/NotFound'

/**
 * Route error screen, so a crash or a failed page download is not reported as a missing page.
 *
 * @returns The 404 page for a 404 response, otherwise an error message with a reload button
 */
export function RouteError(): JSX.Element {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />

  return (
    <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">The page could not be displayed. Reloading may fix it.</p>
      <Button onClick={() => window.location.reload()}>Reload</Button>
    </div>
  )
}
