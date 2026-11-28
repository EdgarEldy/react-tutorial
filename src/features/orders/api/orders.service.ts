/**
 * Authenticated order service.
 * WHY: Order transport, flat pagination, and checkout semantics stay in one API module.
 */

import { api } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type {
  OrderRequest,
  OrderResponse,
  OrderStatusUpdateRequest,
} from '../types'

/**
 * Build Axios parameters for the flat order collection.
 * WHY: Optional filters must be omitted rather than sent as empty values.
 * @param params - Pagination, sorting, and optional customer or product filters
 * @returns Axios-ready query parameters
 */
function buildOrderParams(params: {
  page: number
  size: number
  sort?: string
  customerId?: number
  productId?: number
}): Record<string, number | string> {
  const query: Record<string, number | string> = {
    page: params.page,
    size: params.size,
  }
  if (params.sort) query.sort = params.sort
  if (params.customerId !== undefined) query.customerId = params.customerId
  if (params.productId !== undefined) query.productId = params.productId
  return query
}

/**
 * Fetch a flat paginated order collection.
 * @param params - Pagination, sorting, and optional filter identifiers
 * @returns Flat PageResponse containing order rows
 */
export async function getOrders(params: {
  page: number
  size: number
  sort?: string
  customerId?: number
  productId?: number
}): Promise<PageResponse<OrderResponse>> {
  const res = await api.get<ApiResponse<PageResponse<OrderResponse>>>(
    '/orders',
    { params: buildOrderParams(params) },
  )
  return res.data.data
}

/**
 * Fetch one order with embedded customer and product data.
 * @param id - Numeric order identifier
 * @returns Order detail response
 */
export async function getOrder(id: number): Promise<OrderResponse> {
  const res = await api.get<ApiResponse<OrderResponse>>(`/orders/${id}`)
  return res.data.data
}

/**
 * Checkout the authenticated user's cart without an HTTP request body.
 * WHY: Sending no body preserves the server-authoritative cart checkout contract.
 * @returns Server-created order with total_amount
 */
export async function checkout(): Promise<OrderResponse> {
  const res = await api.post<ApiResponse<OrderResponse>>('/orders')
  return res.data.data
}

/**
 * Directly edit an order as an administrator.
 * @param id - Numeric order identifier
 * @param body - Customer, product, and quantity fields
 * @returns Updated order response
 */
export async function updateOrder(
  id: number,
  body: OrderRequest,
): Promise<OrderResponse> {
  const res = await api.put<ApiResponse<OrderResponse>>(`/orders/${id}`, body)
  return res.data.data
}

/**
 * Update an order status as an administrator.
 * @param id - Numeric order identifier
 * @param body - Supported order status
 * @returns Updated order response
 */
export async function updateStatus(
  id: number,
  body: OrderStatusUpdateRequest,
): Promise<OrderResponse> {
  const res = await api.patch<ApiResponse<OrderResponse>>(
    `/orders/${id}/status`,
    body,
  )
  return res.data.data
}

/**
 * Delete an order as an administrator.
 * @param id - Numeric order identifier
 * @returns Promise resolved after the delete completes
 */
export async function deleteOrder(id: number): Promise<void> {
  await api.delete<ApiResponse<null>>(`/orders/${id}`)
}
