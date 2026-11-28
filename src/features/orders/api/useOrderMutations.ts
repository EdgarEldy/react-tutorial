/**
 * TanStack Query mutation hooks for order and cart writes.
 * WHY: Mutations centralize invalidation and keep dialog components free from cache internals.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { UseMutationResult } from '@tanstack/react-query'
import type {
  CartItemRequest,
  CartItemUpdateRequest,
  CartResponse,
  OrderRequest,
  OrderResponse,
  OrderStatusUpdateRequest,
} from '../types'
import {
  addItem,
  clearCart,
  removeItem,
  updateItem,
} from './cart.service'
import { cartKeys } from './useCart'
import { ordersKeys } from './useOrders'
import {
  checkout,
  deleteOrder,
  updateOrder,
  updateStatus,
} from './orders.service'

/**
 * Mutation hook for adding a cart item.
 * @returns Mutation result for a cart item request
 */
export function useAddCartItem(): UseMutationResult<
  CartResponse,
  Error,
  CartItemRequest,
  unknown
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CartItemRequest) => addItem(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cartKeys.current })
    },
  })
}

/**
 * Mutation hook for updating a cart item quantity.
 * @returns Mutation result for item identifier and quantity
 */
export function useUpdateCartItem(): UseMutationResult<
  CartResponse,
  Error,
  { itemId: number; body: CartItemUpdateRequest },
  unknown
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ itemId, body }: { itemId: number; body: CartItemUpdateRequest }) =>
      updateItem(itemId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cartKeys.current })
    },
  })
}

/**
 * Mutation hook for removing a cart item.
 * @returns Mutation result for a cart item identifier
 */
export function useRemoveCartItem(): UseMutationResult<CartResponse, Error, number, unknown> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (itemId: number) => removeItem(itemId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cartKeys.current })
    },
  })
}

/**
 * Mutation hook for clearing the authenticated cart.
 * @returns Mutation result for clearing the cart
 */
export function useClearCart(): UseMutationResult<CartResponse, Error, void, unknown> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => clearCart(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cartKeys.current })
    },
  })
}

/**
 * Mutation hook for cart checkout.
 * WHY: Checkout invalidates both cart and order caches because it consumes cart state and creates an order.
 * @returns Mutation result for the server-created order
 */
export function useCheckout(): UseMutationResult<OrderResponse, Error, void, unknown> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => checkout(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cartKeys.current })
      void queryClient.invalidateQueries({ queryKey: ordersKeys.all })
    },
  })
}

/**
 * Mutation hook for direct order edits.
 * @returns Mutation result for order identifier and edit request
 */
export function useUpdateOrder(): UseMutationResult<
  OrderResponse,
  Error,
  { id: number; body: OrderRequest },
  unknown
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: OrderRequest }) =>
      updateOrder(id, body),
    onSuccess: (_order, variables) => {
      void queryClient.invalidateQueries({ queryKey: ordersKeys.all })
      void queryClient.invalidateQueries({
        queryKey: ordersKeys.detail(variables.id),
      })
    },
  })
}

/**
 * Mutation hook for administrator status changes.
 * @returns Mutation result for order identifier and status request
 */
export function useUpdateOrderStatus(): UseMutationResult<
  OrderResponse,
  Error,
  { id: number; body: OrderStatusUpdateRequest },
  unknown
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: OrderStatusUpdateRequest }) =>
      updateStatus(id, body),
    onSuccess: (_order, variables) => {
      void queryClient.invalidateQueries({ queryKey: ordersKeys.all })
      void queryClient.invalidateQueries({
        queryKey: ordersKeys.detail(variables.id),
      })
    },
  })
}

/**
 * Mutation hook for administrator order deletion.
 * @returns Mutation result for an order identifier
 */
export function useDeleteOrder(): UseMutationResult<void, Error, number, unknown> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteOrder(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ordersKeys.all })
    },
  })
}
