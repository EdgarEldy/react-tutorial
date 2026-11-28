/**
 * TanStack Query read hooks for order collections and details.
 * WHY: Filtered order queries need descriptive keys so pagination and filters keep separate cache entries.
 */

import { useQuery } from '@tanstack/react-query'
import type { UseQueryResult } from '@tanstack/react-query'
import type { PageResponse } from '@/types/api'
import type { OrderResponse } from '../types'
import { getOrder, getOrders } from './orders.service'

/**
 * Query keys scoped to order reads and mutation invalidation.
 * WHY: Shared roots allow every order write to refresh matching collection and detail views.
 */
export const ordersKeys = {
  all: ['orders'] as const,
  list: (params: {
    page: number
    size: number
    sort?: string
    customerId?: number
    productId?: number
  }) => ['orders', 'list', params] as const,
  detail: (id: number) => ['orders', 'detail', id] as const,
}

/**
 * Fetch the flat paginated order collection.
 * @param params - Pagination, sorting, and optional customer or product filters
 * @returns TanStack Query result for a flat PageResponse
 */
export function useOrders(params: {
  page: number
  size: number
  sort?: string
  customerId?: number
  productId?: number
}): UseQueryResult<PageResponse<OrderResponse>, Error> {
  return useQuery({
    queryKey: ordersKeys.list(params),
    queryFn: () => getOrders(params),
  })
}

/**
 * Fetch one order detail response.
 * @param id - Numeric order identifier
 * @returns TanStack Query result for the order detail
 */
export function useOrder(
  id: number | undefined,
): UseQueryResult<OrderResponse, Error> {
  return useQuery({
    queryKey: ordersKeys.detail(id ?? 0),
    queryFn: () => {
      if (id === undefined) {
        throw new Error('Order id is required')
      }
      return getOrder(id)
    },
    enabled: id !== undefined,
  })
}
