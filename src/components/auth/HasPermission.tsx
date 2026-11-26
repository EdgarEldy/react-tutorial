/**
 * HasPermission component -- conditional rendering based on a fine-grained
 * RESOURCE:ACTION permission.
 *
 * WHY a component instead of inline ternaries?
 * Same rationale as HasRole: it makes intent explicit in JSX and avoids
 * repeating the null-fallback ternary in every component that needs it.
 *
 * Permissions are more granular than roles. Use this component when a UI
 * action is gated on a specific capability (e.g. PRODUCT:WRITE) rather than
 * a broad role (ADMIN).
 *
 * Usage:
 *   <HasPermission permission="PRODUCT:WRITE">
 *     <Button>Edit product</Button>
 *   </HasPermission>
 */

import type { ReactNode } from 'react'
import { useHasPermission } from '@/hooks/useHasPermission'

/** Props for HasPermission. */
interface HasPermissionProps {
  /**
   * Permission string in RESOURCE:ACTION format (e.g. 'PRODUCT:WRITE').
   * Comparison is case-insensitive.
   */
  permission: string
  /** Content to render when the user holds the permission. */
  children: ReactNode
  /**
   * Optional content to render when the user does NOT hold the permission.
   * Defaults to null.
   */
  fallback?: ReactNode
}

/**
 * Renders `children` when the authenticated user holds the given permission.
 * Renders `fallback` (default null) otherwise.
 *
 * @param props.permission - RESOURCE:ACTION permission string
 * @param props.children - Rendered when the user has the permission
 * @param props.fallback - Rendered when the user does not have the permission
 */
export function HasPermission({
  permission,
  children,
  fallback = null,
}: HasPermissionProps): JSX.Element {
  const hasPermission = useHasPermission(permission)
  return <>{hasPermission ? children : fallback}</>
}
