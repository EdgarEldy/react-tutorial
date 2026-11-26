/**
 * EmptyState component -- rendered when a list has no items.
 *
 * WHY a dedicated empty state?
 * Every list page must have three explicit states: loading, error and empty.
 * This component handles the empty case in a consistent, friendly way.
 * Without it, components typically render nothing (a blank area), which
 * is confusing and looks like a loading or rendering bug to users.
 */

import type { ReactNode } from 'react'

/** Props for EmptyState. */
interface EmptyStateProps {
  /** Primary message, e.g. 'No categories yet'. */
  title: string
  /** Optional secondary explanation. */
  description?: string
  /**
   * Optional content rendered below the description.
   * Typically a "Create" button for ADMIN users.
   */
  action?: ReactNode
}

/**
 * Centered empty state with title, optional description and optional action.
 *
 * Usage:
 *   if (categories.length === 0) {
 *     return (
 *       <EmptyState
 *         title="No categories yet"
 *         description="Create the first category to get started."
 *         action={<HasRole role="ADMIN"><Button>Create category</Button></HasRole>}
 *       />
 *     )
 *   }
 *
 * @param props - EmptyStateProps
 * @returns {JSX.Element} Centered empty state UI
 */
export function EmptyState({ title, description, action }: EmptyStateProps): JSX.Element {
  return (
    <div className="flex min-h-[30vh] flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-8 text-center">
      <h3 className="text-lg font-semibold">{title}</h3>
      {description && (
        <p className="text-sm text-muted-foreground max-w-sm">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
