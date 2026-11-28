/**
 * TanStack Query read hooks for the users feature.
 *
 * WHY separate read hooks from mutation hooks?
 * useQuery (reads) and useMutation (writes) have very different lifecycles.
 * Reads are cached and re-used by multiple components simultaneously; mutations
 * are one-shot operations triggered by user actions. Splitting them into two
 * files keeps each file focused and makes imports self-documenting:
 * `import { useUsers } from './useUsers'` vs `import { useDeleteUser } from
 * './useUserMutations'`.
 */

import { useQuery } from '@tanstack/react-query'
import { getUser, getUsers } from './users.service'
import type { PageResponse } from '@/types/api'
import type { UserResponse } from '../types'

/** Query key factory ensures consistent keys across the users feature. */
export const usersKeys = {
  /** All users queries: used to invalidate the whole list cache on mutation. */
  all: ['users'] as const,
  /** Specific list query keyed by pagination params. */
  list: (params: { page: number; size: number; sort?: string }) =>
    ['users', 'list', params] as const,
  /** Specific detail query keyed by user id. */
  detail: (id: number) => ['users', 'detail', id] as const,
}

/**
 * Fetch a paginated list of users; params are in the queryKey so each page
 * is cached independently and navigating back shows data instantly.
 *
 * @param params - Pagination params (page, size, sort)
 * @returns useQuery result with data typed as PageResponse<UserResponse>
 */
export function useUsers(
  params: { page: number; size: number; sort?: string },
): ReturnType<typeof useQuery<PageResponse<UserResponse>>> {
  return useQuery({
    queryKey: usersKeys.list(params),
    queryFn: () => getUsers(params),
  })
}

/**
 * Fetch a single user by id; query is disabled when id is undefined to avoid
 * a spurious request before a dialog or detail view is opened.
 *
 * @param id - Numeric user id, or undefined when no user is selected
 * @returns useQuery result with data typed as UserResponse
 */
export function useUser(
  id: number | undefined,
): ReturnType<typeof useQuery<UserResponse>> {
  return useQuery({
    queryKey: usersKeys.detail(id ?? 0),
    queryFn: () => getUser(id as number),
    // Only run the query when a valid id is available
    enabled: id !== undefined,
  })
}
