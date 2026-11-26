/**
 * ErrorBanner component -- inline error display with retry action.
 *
 * WHY a shared ErrorBanner?
 * Every list and detail page must handle the error state explicitly. Without
 * a shared component, each page would inline its own styled error area, leading
 * to inconsistency and forgetting to include a retry button. This component
 * provides the standard error state required by the tutorial spec.
 *
 * The retry callback is optional because some error kinds (UNAUTHENTICATED,
 * FORBIDDEN) have no sensible retry action -- the user needs to log in or
 * navigate away. For those, omit `onRetry` and only the error message is shown.
 */

import { AlertCircle, RefreshCcw } from 'lucide-react'
import type { AppError } from '@/types/api'
import { Button } from '@/components/ui/button'

/** Props for ErrorBanner. */
interface ErrorBannerProps {
  /**
   * The AppError to display. If a plain Error is passed, its `message` is
   * shown. If `error` is null/undefined, nothing is rendered.
   */
  error: AppError | Error | unknown
  /**
   * Optional retry callback. When provided, a "Try again" button is shown.
   * Typically pass `() => void refetch()` from useQuery.
   */
  onRetry?: () => void
}

/**
 * Extract a user-readable message from any error value.
 * Handles AppError, plain Error and unknown thrown values.
 *
 * @param error - Any error value
 * @returns User-facing error message string
 */
function getErrorMessage(error: unknown): string {
  if (error === null || error === undefined) return 'An unexpected error occurred.'
  if (typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  return 'An unexpected error occurred.'
}

/**
 * Inline error banner with an alert icon, error message and optional retry.
 *
 * Usage:
 *   if (isError) return <ErrorBanner error={error} onRetry={refetch} />
 *
 * @param props - ErrorBannerProps
 * @returns {JSX.Element} Error banner, or empty fragment when error is falsy
 */
export function ErrorBanner({ error, onRetry }: ErrorBannerProps): JSX.Element {
  if (!error) return <></>

  const message = getErrorMessage(error)

  return (
    <div
      className="flex flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4"
      role="alert"
    >
      <div className="flex items-start gap-3">
        {/* AlertCircle gives the user an immediate visual cue that this is an error */}
        <AlertCircle className="h-5 w-5 flex-shrink-0 text-destructive mt-0.5" aria-hidden="true" />
        <p className="text-sm text-destructive">{message}</p>
      </div>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="self-start"
        >
          <RefreshCcw className="h-4 w-4" />
          Try again
        </Button>
      )}
    </div>
  )
}
