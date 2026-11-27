/**
 * TanStack Query read hooks for category collections and details.
 * WHY: Query keys keep pagination and detail cache entries separate and invalidatable.
 */

import { useQuery } from '@tanstack/react-query'
import type { PageResponse } from '@/types/api'
import type { CategoryResponse } from '../types'
import { getAllCategories, getCategories, getCategory } from './categories.service'

/**
 * Query keys scoped to category reads and mutation invalidation.
 * WHY: A shared key factory prevents mutation hooks and pages from drifting on cache names.
 */
export const categoriesKeys = {
  all: ['categories'] as const,
  list: (params: { page: number; size: number; sort?: string }) =>
    ['categories', 'list', params] as const,
  allList: ['categories', 'all-list'] as const,
  detail: (id: number) => ['categories', 'detail', id] as const,
}

/**
 * Fetch a paginated public category page.
 * @param params - Pagination parameters for the category collection
 * @returns TanStack Query result for a PageResponse of categories
 */
export function useCategories(
  params: { page: number; size: number; sort?: string },
): ReturnType<typeof useQuery<PageResponse<CategoryResponse>>> {
  return useQuery({
    queryKey: categoriesKeys.list(params),
    queryFn: () => getCategories(params),
  })
}

/**
 * Fetch all categories for later category selectors.
 * @returns TanStack Query result for a category array
 */
export function useAllCategories(): ReturnType<typeof useQuery<CategoryResponse[]>> {
  return useQuery({
    queryKey: categoriesKeys.allList,
    queryFn: getAllCategories,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Fetch one public category detail response.
 * @param id - Numeric category identifier
 * @returns TanStack Query result for a category with its products
 */
export function useCategory(
  id: number | undefined,
): ReturnType<typeof useQuery<CategoryResponse>> {
  return useQuery({
    queryKey: categoriesKeys.detail(id ?? 0),
    queryFn: () => {
      if (id === undefined) {
        throw new Error('Category id is required')
      }
      return getCategory(id)
    },
    enabled: id !== undefined,
  })
}
