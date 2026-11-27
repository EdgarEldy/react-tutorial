/**
 * Roles service: Axios wrappers for all /api/v1/roles endpoints.
 *
 * WHY pass size=1000 in getAllRoles?
 * The ManageRolesDialog and ManagePermissionsDialog need every role and
 * permission to render their checkbox lists. The backend paginates these
 * endpoints; passing a large size in a single call avoids implementing a
 * multi-page fetch loop in the UI. This pattern is documented in the README as
 * the recommended approach for "select options" data.
 *
 * All functions use the authenticated api instance (ADMIN required).
 */

import { api } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type {
  RoleResponse,
  RoleRequest,
  UpdateRolePermissionsRequest,
} from '../types'

/**
 * Fetch a paginated page of roles (ADMIN only).
 *
 * @param params - Pagination params: page (0-based), size, sort
 * @returns PageResponse containing a content array of RoleResponse
 */
export async function getRoles(
  params: { page: number; size: number; sort?: string },
): Promise<PageResponse<RoleResponse>> {
  const res = await api.get<ApiResponse<PageResponse<RoleResponse>>>('/roles', { params })
  return res.data.data
}

/**
 * Fetch all roles in a single call by passing a large page size.
 * Used to populate the ManageRolesDialog checkbox list.
 *
 * @returns All roles as a flat array
 */
export async function getAllRoles(): Promise<RoleResponse[]> {
  // size=1000 ensures all roles fit in one page; a real app would paginate
  const res = await api.get<ApiResponse<PageResponse<RoleResponse>>>('/roles', {
    params: { page: 0, size: 1000 },
  })
  return res.data.data.content
}

/**
 * Create a new role (ADMIN only).
 *
 * @param body - Role name
 * @returns Created RoleResponse
 */
export async function createRole(body: RoleRequest): Promise<RoleResponse> {
  const res = await api.post<ApiResponse<RoleResponse>>('/roles', body)
  return res.data.data
}

/**
 * Update an existing role's name (ADMIN only).
 *
 * @param id - Numeric role id
 * @param body - New role name
 * @returns Updated RoleResponse
 */
export async function updateRole(id: number, body: RoleRequest): Promise<RoleResponse> {
  const res = await api.put<ApiResponse<RoleResponse>>(`/roles/${id}`, body)
  return res.data.data
}

/**
 * Delete a role (ADMIN only).
 * Returns 422 (BUSINESS_RULE) when the role is still assigned to at least one user.
 *
 * @param id - Numeric role id to delete
 * @returns void
 */
export async function deleteRole(id: number): Promise<void> {
  await api.delete<ApiResponse<null>>(`/roles/${id}`)
}

/**
 * Update role permissions via diff (ADMIN only); missing both arrays returns 400.
 * @param roleId - Numeric role id
 * @param body - Diff with add and/or remove arrays of permission ids
 * @returns Updated RoleResponse with the new permissions list
 */
export async function updateRolePermissions(
  roleId: number,
  body: UpdateRolePermissionsRequest,
): Promise<RoleResponse> {
  const res = await api.patch<ApiResponse<RoleResponse>>(
    `/roles/${roleId}/permissions`,
    body,
  )
  return res.data.data
}
