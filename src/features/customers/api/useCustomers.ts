/**
 * TanStack Query read hooks for customer collections and details.
 * WHY: Descriptive query keys isolate search, pagination, detail, and order-history cache entries.
 */

import { useQuery } from '@tanstack/react-query'
import type { PageResponse } from '@/types/api'
import type { CustomerResponse, OrderResponse } from '../types'
import { getAll, getById, getOrders } from './customers.service'

/**
 * Query keys scoped to customer reads and mutation invalidation.
 * WHY: Every customer view can invalidate the collection without clearing unrelated server state.
 */
export const customersKeys = {
  all: ['customers'] as const,
  list: (params: { page: number; size: number; sort?: string; search?: string }) =>
    ['customers', 'list', params] as const,
  detail: (id: number) => ['customers', 'detail', id] as const,
  orders: (
    id: number,
    params: { page: number; size: number; sort?: string },
  ) => ['customers', 'detail', id, 'orders', params] as const,
}

/**
 * Fetch a paginated authenticated customer collection.
 * @param params - Pagination, sorting, and optional search values
 * @returns TanStack Query result for a PageResponse of customers
 */
export function useCustomers(params: {
  page: number
  size: number
  sort?: string
  search?: string
}): ReturnType<typeof useQuery<PageResponse<CustomerResponse>>> {
  return useQuery({
    queryKey: customersKeys.list(params),
    queryFn: () => getAll(params),
  })
}

/**
 * Fetch one authenticated customer detail response.
 * @param id - Numeric customer identifier
 * @returns TanStack Query result for a customer detail
 */
export function useCustomer(
  id: number | undefined,
): ReturnType<typeof useQuery<CustomerResponse>> {
  return useQuery({
    queryKey: customersKeys.detail(id ?? 0),
    queryFn: () => {
      if (id === undefined) {
        throw new Error('Customer id is required')
      }
      return getById(id)
    },
    enabled: id !== undefined,
  })
}

/**
 * Fetch paginated authenticated order history for one customer.
 * @param id - Numeric customer identifier
 * @param params - Pagination and sorting values
 * @returns TanStack Query result for a PageResponse of orders
 */
export function useCustomerOrders(
  id: number | undefined,
  params: { page: number; size: number; sort?: string },
): ReturnType<typeof useQuery<PageResponse<OrderResponse>>> {
  return useQuery({
    queryKey: customersKeys.orders(id ?? 0, params),
    queryFn: () => {
      if (id === undefined) {
        throw new Error('Customer id is required')
      }
      return getOrders(id, params)
    },
    enabled: id !== undefined,
  })
}
