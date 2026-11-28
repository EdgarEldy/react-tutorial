/**
 * Users feature TypeScript interfaces.
 *
 * WHY re-export UserResponse and UpdateProfileRequest from auth types?
 * UserResponse was first defined in the auth feature because login and /auth/me
 * return it. Rather than duplicating the interface, we re-export it here so the
 * users feature has a single import path and students see that types can be
 * shared across features without a redundant copy.
 *
 * UpdateUserRolesRequest is defined here because it is exclusive to the RBAC
 * user-administration endpoints: it is never used by the auth feature.
 */

// Shared with the auth feature (same backend UserResponse model).
export type { UserResponse, UpdateProfileRequest } from '@/features/auth/types'

/**
 * Body for PATCH /api/v1/users/{id}/roles.
 *
 * WHY a diff instead of a full replacement?
 * Sending the complete role list on every save would cause a race condition when
 * two admins edit the same user concurrently. The backend accepts only the
 * changes: ids in `add` are granted, ids in `remove` are revoked in one atomic
 * call. The UI computes the diff by comparing the original set with the new set.
 */
export interface UpdateUserRolesRequest {
  /** Role ids to grant to the user. */
  add?: number[]
  /** Role ids to revoke from the user. */
  remove?: number[]
}
