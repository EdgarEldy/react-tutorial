/**
 * Users service: Axios wrappers for all /api/v1/users endpoints.
 *
 * WHY a dedicated service for users?
 * The auth service already wraps /auth/me and PUT /users/{id} for the profile
 * page. The users service handles the full administration surface: paginated
 * list, detail, lock/unlock, delete, and role assignment. Separating these
 * concerns keeps the auth service focused on session management while the
 * users service owns the RBAC admin operations.
 *
 * All functions use the authenticated `api` instance because every endpoint
 * under /api/v1/users requires the ADMIN role. Services never call toast or
 * navigate; that belongs to the calling hook's onSuccess/onError handlers.
 */

import { api } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type {
  UserResponse,
  UpdateProfileRequest,
  UpdateUserRolesRequest,
} from '../types'

/**
 * Fetch a paginated list of users (ADMIN only).
 *
 * @param params - Pagination params: page (0-based), size, sort
 * @returns PageResponse containing a content array of UserResponse
 */
export async function getUsers(
  params: { page: number; size: number; sort?: string },
): Promise<PageResponse<UserResponse>> {
  const res = await api.get<ApiResponse<PageResponse<UserResponse>>>('/users', { params })
  return res.data.data
}

/**
 * Fetch a single user by id, with their roles and permissions (ADMIN only).
 *
 * @param id - Numeric user id
 * @returns UserResponse with the roles array populated
 */
export async function getUser(id: number): Promise<UserResponse> {
  const res = await api.get<ApiResponse<UserResponse>>(`/users/${id}`)
  return res.data.data
}

/**
 * Update a user's username and/or email (ADMIN only); returns 422 when taken.
 * @param id - Numeric user id
 * @param body - Fields to update (both optional; send only changed fields)
 * @returns Updated UserResponse
 */
export async function updateUser(
  id: number,
  body: UpdateProfileRequest,
): Promise<UserResponse> {
  const res = await api.put<ApiResponse<UserResponse>>(`/users/${id}`, body)
  return res.data.data
}

/**
 * Delete a user account permanently (ADMIN only).
 *
 * @param id - Numeric user id to delete
 * @returns void
 */
export async function deleteUser(id: number): Promise<void> {
  await api.delete<ApiResponse<null>>(`/users/${id}`)
}

/**
 * Lock a user account, preventing them from logging in (ADMIN only).
 * Returns 422 (BUSINESS_RULE) when an admin attempts to lock their own account.
 *
 * @param id - Numeric user id to lock
 * @returns Updated UserResponse with account_locked: true
 */
export async function lockUser(id: number): Promise<UserResponse> {
  const res = await api.patch<ApiResponse<UserResponse>>(`/users/${id}/lock`)
  return res.data.data
}

/**
 * Unlock a previously locked user account (ADMIN only).
 *
 * @param id - Numeric user id to unlock
 * @returns Updated UserResponse with account_locked: false
 */
export async function unlockUser(id: number): Promise<UserResponse> {
  const res = await api.patch<ApiResponse<UserResponse>>(`/users/${id}/unlock`)
  return res.data.data
}

/**
 * Update roles via diff payload (ADMIN only): add lists new ids, remove lists
 * revoked ones. Missing both or overlap returns 400.
 * @param id - Numeric user id
 * @param body - Diff with add and/or remove arrays of role ids
 * @returns Updated UserResponse with the new roles list
 */
export async function updateUserRoles(
  id: number,
  body: UpdateUserRolesRequest,
): Promise<UserResponse> {
  const res = await api.patch<ApiResponse<UserResponse>>(`/users/${id}/roles`, body)
  return res.data.data
}
