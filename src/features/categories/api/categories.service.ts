/**
 * Category service: Axios wrappers for the category REST endpoints.
 * WHY: Feature components receive unwrapped domain data while transport details stay in one service.
 */

import { api, publicApi } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { CategoryRequest, CategoryResponse } from '../types'

/**
 * Fetch a paginated category page through the public API.
 * @param params - Pagination parameters for the category collection
 * @returns PageResponse containing category rows
 */
export async function getCategories(
  params: { page: number; size: number; sort?: string },
): Promise<PageResponse<CategoryResponse>> {
  const res = await publicApi.get<ApiResponse<PageResponse<CategoryResponse>>>(
    '/categories',
    { params },
  )
  return res.data.data
}

/**
 * Fetch every category for category selectors used by later features.
 * @returns All category rows from a large public API page
 */
export async function getAllCategories(): Promise<CategoryResponse[]> {
  const res = await publicApi.get<ApiResponse<PageResponse<CategoryResponse>>>(
    '/categories',
    { params: { page: 0, size: 1000 } },
  )
  return res.data.data.content
}

/**
 * Fetch one public category with its nested products.
 * @param id - Numeric category identifier
 * @returns Category detail response
 */
export async function getCategory(id: number): Promise<CategoryResponse> {
  const res = await publicApi.get<ApiResponse<CategoryResponse>>(`/categories/${id}`)
  return res.data.data
}

/**
 * Create a category through the authenticated administrator API.
 * @param body - Category name payload
 * @returns Created category response
 */
export async function createCategory(body: CategoryRequest): Promise<CategoryResponse> {
  const res = await api.post<ApiResponse<CategoryResponse>>('/categories', body)
  return res.data.data
}

/**
 * Update a category through the authenticated administrator API.
 * @param id - Numeric category identifier
 * @param body - Updated category name payload
 * @returns Updated category response
 */
export async function updateCategory(
  id: number,
  body: CategoryRequest,
): Promise<CategoryResponse> {
  const res = await api.put<ApiResponse<CategoryResponse>>(`/categories/${id}`, body)
  return res.data.data
}

/**
 * Delete a category through the authenticated administrator API.
 * @param id - Numeric category identifier
 * @returns Promise resolved after the backend delete completes
 */
export async function deleteCategory(id: number): Promise<void> {
  await api.delete<ApiResponse<null>>(`/categories/${id}`)
}
