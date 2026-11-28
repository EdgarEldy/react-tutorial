/**
 * Permissions service: Axios wrappers for all /api/v1/permissions endpoints.
 *
 * WHY no update endpoint?
 * The API contract defines only GET (paginated), POST and DELETE for permissions.
 * Updating a permission would change its identity (resource + action together
 * form the permission key), so the backend requires delete + recreate instead.
 *
 * getAllPermissions uses size=1000 to retrieve all permissions in one request
 * for use in the ManagePermissionsDialog checkbox list.
 */

import { api } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { PermissionResponse, PermissionRequest } from '../types'

/**
 * Fetch a paginated page of permissions (ADMIN only).
 *
 * @param params - Pagination params: page (0-based), size, sort
 * @returns PageResponse containing a content array of PermissionResponse
 */
export async function getPermissions(
  params: { page: number; size: number; sort?: string },
): Promise<PageResponse<PermissionResponse>> {
  const res = await api.get<ApiResponse<PageResponse<PermissionResponse>>>(
    '/permissions',
    { params },
  )
  return res.data.data
}

/**
 * Fetch all permissions as a flat array for populating checkbox dialog lists.
 * Passes size=1000 to retrieve all permissions in one network round-trip.
 *
 * @returns All permissions as a flat array
 */
export async function getAllPermissions(): Promise<PermissionResponse[]> {
  const res = await api.get<ApiResponse<PageResponse<PermissionResponse>>>(
    '/permissions',
    { params: { page: 0, size: 1000 } },
  )
  return res.data.data.content
}

/**
 * Create a new permission (ADMIN only).
 *
 * @param body - Resource and action names
 * @returns Created PermissionResponse
 */
export async function createPermission(
  body: PermissionRequest,
): Promise<PermissionResponse> {
  const res = await api.post<ApiResponse<PermissionResponse>>('/permissions', body)
  return res.data.data
}

/**
 * Delete a permission (ADMIN only).
 * Returns 422 (BUSINESS_RULE) when the permission is still assigned to a role.
 *
 * @param id - Numeric permission id to delete
 * @returns void
 */
export async function deletePermission(id: number): Promise<void> {
  await api.delete<ApiResponse<null>>(`/permissions/${id}`)
}
