/**
 * HasRole component -- conditional rendering based on role.
 *
 * WHY a component in addition to the useHasRole hook?
 * The hook is for imperative checks inside logic (e.g. disabling a button
 * conditionally with a ternary). The component is for declarative rendering
 * in JSX: it reads more naturally than ternary expressions with null fallbacks.
 *
 * Both delegate to the same useHasRole hook so the comparison logic is in
 * one place.
 *
 * Usage:
 *   <HasRole role="ADMIN">
 *     <Button>Delete category</Button>
 *   </HasRole>
 *
 * This renders the button only for ADMIN users. No fallback UI is shown by
 * default; pass `fallback` for an alternative element.
 */

import type { ReactNode } from 'react'
import { useHasRole } from '@/hooks/useHasRole'

/** Props for HasRole. */
interface HasRoleProps {
  /** The role name required to render children, e.g. 'ADMIN'. */
  role: string
  /** Content to render when the user holds the role. */
  children: ReactNode
  /**
   * Optional content to render when the user does NOT hold the role.
   * Defaults to null (renders nothing).
   */
  fallback?: ReactNode
}

/**
 * Renders `children` when the authenticated user holds the given role.
 * Renders `fallback` (default null) otherwise.
 *
 * @param props.role - Required role name (case-insensitive)
 * @param props.children - Rendered when the user has the role
 * @param props.fallback - Rendered when the user does not have the role
 */
export function HasRole({ role, children, fallback = null }: HasRoleProps): JSX.Element {
  const hasRole = useHasRole(role)
  // The cast to JSX.Element is safe because ReactNode includes JSX.Element
  // and null; TypeScript needs the explicit cast here.
  return <>{hasRole ? children : fallback}</>
}
