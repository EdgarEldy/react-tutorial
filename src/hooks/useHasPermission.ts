/**
 * useHasPermission hook -- imperative RBAC permission check.
 *
 * WHY a separate hook from useHasRole?
 * Roles are coarse-grained (ADMIN, USER). Permissions are fine-grained
 * (PRODUCT:READ, PRODUCT:WRITE). Some UI decisions depend on specific
 * permissions rather than a role. This hook reads from the same Zustand
 * store but checks the `permissions` array instead of `roles`.
 *
 * Permission format: `RESOURCE:ACTION` (e.g. 'PRODUCT:READ', 'CATEGORY:WRITE').
 * The backend populates the JWT `permissions` claim with all permissions
 * granted to the user via their roles.
 *
 * Usage:
 *   const canEditProduct = useHasPermission('PRODUCT:WRITE')
 *
 * For declarative rendering, use the <HasPermission permission="PRODUCT:WRITE">
 * component instead.
 */

import { useAuthStore } from '@/stores/auth.store'

/**
 * Returns true when the currently authenticated user holds the given permission.
 *
 * The comparison is case-insensitive; 'product:write' and 'PRODUCT:WRITE'
 * are treated as the same permission.
 * Returns false when the user is not authenticated.
 *
 * @param permission - Permission string in RESOURCE:ACTION format (e.g. 'PRODUCT:READ')
 * @returns {boolean} True when the user holds the permission
 */
export function useHasPermission(permission: string): boolean {
  // Selector: only re-renders when the permissions array changes.
  const permissions = useAuthStore((state) => state.permissions)
  // Case-insensitive comparison mirrors useHasRole behaviour.
  return permissions.some((p) => p.toUpperCase() === permission.toUpperCase())
}
