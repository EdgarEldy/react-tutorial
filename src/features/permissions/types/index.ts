/**
 * Permissions feature TypeScript interfaces.
 *
 * WHY re-export PermissionResponse from @/types/api?
 * PermissionResponse is part of RoleResponse, which in turn is part of
 * UserResponse. All three share the @/types/api location to avoid circular
 * imports between the auth and roles features. The permissions feature re-exports
 * PermissionResponse to give its own service and components a local import path.
 *
 * PermissionRequest is defined here because it is exclusive to the permissions
 * administration endpoints (POST /permissions).
 */

// Shared with the roles feature (embedded in RoleResponse.permissions)
export type { PermissionResponse } from '@/types/api'

/**
 * Body for POST /api/v1/permissions.
 * Both fields are required and must not be blank.
 *
 * WHY separate resource and action instead of a combined string?
 * The backend stores them separately and validates each independently.
 * The combined "RESOURCE:ACTION" display is a UI convenience, not the wire format.
 */
export interface PermissionRequest {
  /** Resource name, e.g. "PRODUCT". */
  resource: string
  /** Action name, e.g. "READ" or "WRITE". */
  action: string
}
