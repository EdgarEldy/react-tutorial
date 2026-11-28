/**
 * Product service: Axios wrappers for product REST endpoints.
 * WHY: Components receive unwrapped product data while public and administrator transport stays centralized.
 */

import { api, publicApi } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type {
  ProductFilterParams,
  ProductRequest,
  ProductResponse,
} from '../types'

/**
 * Build Axios query parameters without optional falsy filters.
 * WHY: Empty search fields and zero prices must not reach the public collection endpoint.
 * @param params - Complete pagination and optional product filters
 * @returns Axios-ready parameters containing only meaningful values
 */
function buildProductParams(params: ProductFilterParams): Record<string, string | number> {
  const query: Record<string, string | number> = {
    page: params.page,
    size: params.size,
  }

  if (params.sort) query.sort = params.sort
  if (params.categoryId) query.categoryId = params.categoryId
  if (params.productName?.trim()) query.productName = params.productName.trim()
  if (params.minPrice) query.minPrice = params.minPrice
  if (params.maxPrice) query.maxPrice = params.maxPrice

  return query
}

/**
 * Fetch a public paginated product collection.
 * @param params - Pagination and optional product filters
 * @returns PageResponse containing product rows
 */
export async function getProducts(
  params: ProductFilterParams,
): Promise<PageResponse<ProductResponse>> {
  const res = await publicApi.get<ApiResponse<PageResponse<ProductResponse>>>(
    '/products',
    { params: buildProductParams(params) },
  )
  return res.data.data
}

/**
 * Fetch one public product detail.
 * @param id - Numeric product identifier
 * @returns Product detail response
 */
export async function getProduct(id: number): Promise<ProductResponse> {
  const res = await publicApi.get<ApiResponse<ProductResponse>>(`/products/${id}`)
  return res.data.data
}

/**
 * Create a product through the authenticated administrator API.
 * @param body - Product payload
 * @returns Created product response
 */
export async function createProduct(body: ProductRequest): Promise<ProductResponse> {
  const res = await api.post<ApiResponse<ProductResponse>>('/products', body)
  return res.data.data
}

/**
 * Update a product through the authenticated administrator API.
 * @param id - Numeric product identifier
 * @param body - Updated product payload
 * @returns Updated product response
 */
export async function updateProduct(
  id: number,
  body: ProductRequest,
): Promise<ProductResponse> {
  const res = await api.put<ApiResponse<ProductResponse>>(`/products/${id}`, body)
  return res.data.data
}

/**
 * Delete a product through the authenticated administrator API.
 * @param id - Numeric product identifier
 * @returns Promise resolved after the backend delete completes
 */
export async function deleteProduct(id: number): Promise<void> {
  await api.delete<ApiResponse<null>>(`/products/${id}`)
}
