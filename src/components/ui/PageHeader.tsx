/**
 * PageHeader component -- consistent page title and action area.
 *
 * WHY a shared PageHeader?
 * Every list page has the same layout: a title on the left and an optional
 * "Create" button on the right. Using a shared component ensures consistent
 * spacing, typography and responsive behaviour across all feature pages.
 */

import type { ReactNode } from 'react'

/** Props for PageHeader. */
interface PageHeaderProps {
  /** Page title text, e.g. 'Categories'. */
  title: string
  /** Optional subtitle or description shown below the title. */
  description?: string
  /**
   * Optional content rendered on the right side of the header.
   * Typically a "Create" button wrapped in <HasRole role="ADMIN">.
   */
  actions?: ReactNode
}

/**
 * Renders a page title + optional description and an action area.
 *
 * Usage:
 *   <PageHeader
 *     title="Categories"
 *     description="Manage product categories"
 *     actions={
 *       <HasRole role="ADMIN">
 *         <Button onClick={() => setOpen(true)}>Create category</Button>
 *       </HasRole>
 *     }
 *   />
 *
 * @param props - PageHeaderProps
 * @returns {JSX.Element} Page header with title and optional actions
 */
export function PageHeader({ title, description, actions }: PageHeaderProps): JSX.Element {
  return (
    <div className="mb-6 flex items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}
