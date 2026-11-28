/**
 * Authenticated cart service.
 * WHY: Cart transport stays isolated so order dialogs can add items and preview server totals.
 */

import { api } from '@/lib/axios'
import type { ApiResponse } from '@/types/api'
import type {
  CartItemRequest,
  CartItemUpdateRequest,
  CartResponse,
} from '../types'

/**
 * Fetch the authenticated user's current cart.
 * @returns Current cart with server-computed items and estimate total
 */
export async function getCart(): Promise<CartResponse> {
  const res = await api.get<ApiResponse<CartResponse>>('/cart')
  return res.data.data
}

/**
 * Add a product and quantity to the authenticated user's cart.
 * @param body - Product identifier and positive quantity
 * @returns Updated cart with server-computed total
 */
export async function addItem(body: CartItemRequest): Promise<CartResponse> {
  const res = await api.post<ApiResponse<CartResponse>>('/cart/items', body)
  return res.data.data
}

/**
 * Update one cart item's quantity.
 * @param itemId - Numeric cart item identifier
 * @param body - Positive integer replacement quantity
 * @returns Updated cart response
 */
export async function updateItem(
  itemId: number,
  body: CartItemUpdateRequest,
): Promise<CartResponse> {
  const res = await api.patch<ApiResponse<CartResponse>>(
    `/cart/items/${itemId}`,
    body,
  )
  return res.data.data
}

/**
 * Remove one item from the authenticated user's cart.
 * @param itemId - Numeric cart item identifier
 * @returns Updated cart response
 */
export async function removeItem(itemId: number): Promise<CartResponse> {
  const res = await api.delete<ApiResponse<CartResponse>>(
    `/cart/items/${itemId}`,
  )
  return res.data.data
}

/**
 * Clear every item from the authenticated user's cart.
 * @returns Empty cart response
 */
export async function clearCart(): Promise<CartResponse> {
  const res = await api.delete<ApiResponse<CartResponse>>('/cart')
  return res.data.data
}
