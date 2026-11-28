/**
 * Customer service: authenticated Axios wrappers for customer REST endpoints.
 * WHY: Components receive unwrapped domain data while every customer request stays transport-specific in one module.
 */

import { api } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type {
  CustomerRequest,
  CustomerResponse,
  OrderResponse,
} from '../types'

/**
 * Fetch a paginated customer collection with an optional name search.
 * @param params - Pagination, sorting, and optional name search values
 * @returns PageResponse containing matching customer rows
 */
export async function getAll(params: {
  page: number
  size: number
  sort?: string
  search?: string
}): Promise<PageResponse<CustomerResponse>> {
  const search = params.search?.trim()
  const queryParams = {
    page: params.page,
    size: params.size,
    ...(params.sort !== undefined ? { sort: params.sort } : {}),
    ...(search ? { search } : {}),
  }
  const res = await api.get<ApiResponse<PageResponse<CustomerResponse>>>(
    '/customers',
    { params: queryParams },
  )
  return res.data.data
}

/**
 * Fetch one customer with its ordered product lines and lifetime total.
 * @param id - Numeric customer identifier
 * @returns Customer detail response
 */
export async function getById(id: number): Promise<CustomerResponse> {
  const res = await api.get<ApiResponse<CustomerResponse>>(`/customers/${id}`)
  return res.data.data
}

/**
 * Fetch one customer's paginated order history.
 * @param id - Numeric customer identifier
 * @param params - Pagination and sorting values
 * @returns PageResponse containing the customer's order rows
 */
export async function getOrders(
  id: number,
  params: { page: number; size: number; sort?: string },
): Promise<PageResponse<OrderResponse>> {
  const res = await api.get<ApiResponse<PageResponse<OrderResponse>>>(
    `/customers/${id}/orders`,
    { params },
  )
  return res.data.data
}

/**
 * Create a customer through the authenticated administrator API.
 * @param body - Customer fields accepted for creation
 * @returns Created customer response
 */
export async function create(body: CustomerRequest): Promise<CustomerResponse> {
  const res = await api.post<ApiResponse<CustomerResponse>>('/customers', body)
  return res.data.data
}

/**
 * Update a customer through the authenticated administrator API.
 * @param id - Numeric customer identifier
 * @param body - Complete customer fields accepted for update
 * @returns Updated customer response
 */
export async function update(
  id: number,
  body: CustomerRequest,
): Promise<CustomerResponse> {
  const res = await api.put<ApiResponse<CustomerResponse>>(
    `/customers/${id}`,
    body,
  )
  return res.data.data
}

/**
 * Delete a customer through the authenticated administrator API.
 * @param id - Numeric customer identifier
 * @returns Promise resolved after the backend delete completes
 */
export async function remove(id: number): Promise<void> {
  await api.delete<ApiResponse<null>>(`/customers/${id}`)
}
