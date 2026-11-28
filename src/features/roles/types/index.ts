/**
 * Roles feature TypeScript interfaces.
 *
 * WHY re-export from @/types/api instead of redeclaring?
 * RoleResponse and PermissionResponse were placed in the shared @/types/api file
 * because UserResponse (used by the auth feature) needs to reference RoleResponse.
 * Putting them there breaks a potential circular import: auth/types imports from
 * @/types/api, and @/types/api must not import from any feature. The roles feature
 * re-exports from the shared location to give callers a single feature-local path.
 *
 * RoleRequest and UpdateRolePermissionsRequest are defined here because they are
 * exclusive to the roles administration endpoints.
 */

// Shared type also referenced by UserResponse in the auth feature
export type { RoleResponse, PermissionResponse } from '@/types/api'

/**
 * Body for POST /api/v1/roles and PUT /api/v1/roles/{id}.
 * Only the role_name field is required; the backend generates the id.
 */
export interface RoleRequest {
  /** Name of the role, e.g. "ADMIN" or "MANAGER". Must not be blank. */
  role_name: string
}

/**
 * Body for PATCH /api/v1/roles/{roleId}/permissions.
 *
 * WHY a diff instead of a full replacement?
 * Same rationale as UpdateUserRolesRequest: concurrent edits would race if the
 * full set were sent. The backend applies add and remove atomically.
 */
export interface UpdateRolePermissionsRequest {
  /** Permission ids to assign to this role. */
  add?: number[]
  /** Permission ids to remove from this role. */
  remove?: number[]
}
