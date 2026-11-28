/**
 * TanStack Query read hooks for product collections and details.
 * WHY: Query keys keep filtered pages and detail cache entries separate and invalidatable.
 */

import { useQuery } from '@tanstack/react-query'
import type { UseQueryResult } from '@tanstack/react-query'
import type { PageResponse } from '@/types/api'
import type { ProductFilterParams, ProductResponse } from '../types'
import { getProduct, getProducts } from './products.service'

/**
 * Query keys scoped to product reads and mutation invalidation.
 * WHY: Shared keys prevent list and detail hooks from drifting on cache names.
 */
export const productsKeys = {
  all: ['products'] as const,
  list: (params: ProductFilterParams) =>
    ['products', 'list', params] as const,
  detail: (id: number) => ['products', 'detail', id] as const,
}

/**
 * Fetch a paginated public product collection.
 * @param params - Pagination and optional product filters
 * @returns TanStack Query result for a PageResponse of products
 */
export function useProducts(
  params: ProductFilterParams,
): UseQueryResult<PageResponse<ProductResponse>, Error> {
  return useQuery({
    queryKey: productsKeys.list(params),
    queryFn: () => getProducts(params),
  })
}

/**
 * Fetch one public product detail response.
 * @param id - Numeric product identifier
 * @returns TanStack Query result for a product detail
 */
export function useProduct(
  id: number | undefined,
): UseQueryResult<ProductResponse, Error> {
  return useQuery({
    queryKey: productsKeys.detail(id ?? 0),
    queryFn: () => {
      if (id === undefined) {
        throw new Error('Product id is required')
      }
      return getProduct(id)
    },
    enabled: id !== undefined,
  })
}
