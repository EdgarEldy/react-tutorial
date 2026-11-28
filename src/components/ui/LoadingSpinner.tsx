/**
 * LoadingSpinner component -- visual loading indicator.
 *
 * WHY a shared spinner?
 * Every list page shows a spinner while data is loading. Using one component
 * ensures the spinner is accessible (aria-label), consistently sized and
 * consistently positioned across all features.
 */

import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Props for LoadingSpinner. */
interface LoadingSpinnerProps {
  /**
   * Additional Tailwind classes, e.g. `h-8 w-8` to override the default size.
   */
  className?: string
  /** Accessible label for screen readers. Defaults to 'Loading'. */
  label?: string
}

/**
 * Centered loading spinner with accessible label.
 *
 * Usage:
 *   if (isLoading) return <LoadingSpinner />
 *
 * @param props - LoadingSpinnerProps
 * @returns {JSX.Element} Animated spinner
 */
export function LoadingSpinner({
  className,
  label = 'Loading',
}: LoadingSpinnerProps): JSX.Element {
  return (
    <div className="flex min-h-[30vh] items-center justify-center">
      {/*
        Loader2 from lucide-react is a circular spinner icon.
        The `animate-spin` Tailwind class applies a continuous CSS rotation.
        aria-label gives screen readers meaningful feedback instead of a silent
        invisible icon.
      */}
      <Loader2
        className={cn('h-8 w-8 animate-spin text-primary', className)}
        aria-label={label}
        role="status"
      />
    </div>
  )
}
