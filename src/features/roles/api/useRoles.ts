/**
 * TanStack Query read hooks for the roles feature.
 *
 * WHY export rolesKeys from the read file?
 * The mutation hooks in useRoleMutations.ts need the same keys for cache
 * invalidation. Defining keys once in the read file and importing them from
 * the mutation file keeps the two files in sync without duplication.
 */

import { useQuery } from '@tanstack/react-query'
import { getRoles, getAllRoles } from './roles.service'
import type { PageResponse, RoleResponse } from '@/types/api'

/** Query key factory for the roles feature. */
export const rolesKeys = {
  /** Invalidates all roles queries: used after any mutation. */
  all: ['roles'] as const,
  /** Specific list query keyed by pagination params. */
  list: (params: { page: number; size: number; sort?: string }) =>
    ['roles', 'list', params] as const,
  /** Key for the flat all-roles list used in checkbox dialogs. */
  allList: ['roles', 'all-list'] as const,
}

/**
 * Fetch a paginated page of roles.
 * Re-fetches automatically when params change (new page, size or sort).
 *
 * @param params - Pagination params (page, size, sort)
 * @returns useQuery result with data typed as PageResponse<RoleResponse>
 */
export function useRoles(
  params: { page: number; size: number; sort?: string },
): ReturnType<typeof useQuery<PageResponse<RoleResponse>>> {
  return useQuery({
    queryKey: rolesKeys.list(params),
    queryFn: () => getRoles(params),
  })
}

/**
 * Fetch all roles as a flat array for populating checkbox dialog lists.
 * Uses a stable key so the result is shared between all dialogs that need it.
 *
 * @returns useQuery result with data typed as RoleResponse[]
 */
export function useAllRoles(): ReturnType<typeof useQuery<RoleResponse[]>> {
  return useQuery({
    queryKey: rolesKeys.allList,
    queryFn: getAllRoles,
    // Roles change infrequently; keep the cached list fresh for 5 minutes
    staleTime: 5 * 60 * 1000,
  })
}
