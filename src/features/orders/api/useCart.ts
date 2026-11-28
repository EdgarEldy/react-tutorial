/**
 * TanStack Query read hook for the authenticated cart.
 * WHY: The cart cache gives dialogs a consistent snapshot for item and estimate updates.
 */

import { useQuery } from '@tanstack/react-query'
import type { UseQueryResult } from '@tanstack/react-query'
import type { CartResponse } from '../types'
import { getCart } from './cart.service'

/**
 * Query keys scoped to the authenticated cart.
 * WHY: Cart mutations can invalidate this one key without clearing order caches.
 */
export const cartKeys = {
  current: ['cart', 'current'] as const,
}

/**
 * Fetch the authenticated user's current cart.
 * @param enabled - Whether the cart query should run
 * @returns TanStack Query result for the cart and estimate total
 */
export function useCart(enabled: boolean = true): UseQueryResult<CartResponse, Error> {
  return useQuery({
    queryKey: cartKeys.current,
    queryFn: getCart,
    enabled,
  })
}
