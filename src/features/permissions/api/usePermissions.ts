/**
 * TanStack Query read hooks for the permissions feature.
 *
 * WHY export permissionsKeys from the read file?
 * Mutation hooks import these keys for cache invalidation. A single definition
 * ensures the keys used to write (invalidate) match the keys used to read.
 */

import { useQuery } from '@tanstack/react-query'
import { getPermissions, getAllPermissions } from './permissions.service'
import type { PageResponse, PermissionResponse } from '@/types/api'

/** Query key factory for the permissions feature. */
export const permissionsKeys = {
  /** Invalidates all permissions queries. */
  all: ['permissions'] as const,
  /** Specific list query keyed by pagination params. */
  list: (params: { page: number; size: number; sort?: string }) =>
    ['permissions', 'list', params] as const,
  /** Key for the flat all-permissions list used in checkbox dialogs. */
  allList: ['permissions', 'all-list'] as const,
}

/**
 * Fetch a paginated page of permissions.
 *
 * @param params - Pagination params (page, size, sort)
 * @returns useQuery result with data typed as PageResponse<PermissionResponse>
 */
export function usePermissions(
  params: { page: number; size: number; sort?: string },
): ReturnType<typeof useQuery<PageResponse<PermissionResponse>>> {
  return useQuery({
    queryKey: permissionsKeys.list(params),
    queryFn: () => getPermissions(params),
  })
}

/**
 * Fetch all permissions as a flat array for the ManagePermissionsDialog.
 * Uses staleTime to avoid re-fetching on every dialog open.
 *
 * @returns useQuery result with data typed as PermissionResponse[]
 */
export function useAllPermissions(): ReturnType<typeof useQuery<PermissionResponse[]>> {
  return useQuery({
    queryKey: permissionsKeys.allList,
    queryFn: getAllPermissions,
    staleTime: 5 * 60 * 1000,
  })
}
