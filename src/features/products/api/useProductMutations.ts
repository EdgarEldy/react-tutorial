/**
 * TanStack Query mutation hooks for product writes.
 * WHY: Product create, update, and delete operations share cache invalidation for consistent screens.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { UseMutationResult } from '@tanstack/react-query'
import { createProduct, deleteProduct, updateProduct } from './products.service'
import { productsKeys } from './useProducts'
import type { ProductRequest, ProductResponse } from '../types'

/**
 * Mutation hook for creating an administrator product.
 * @returns Mutation result for a product request
 */
export function useCreateProduct(): UseMutationResult<
  ProductResponse,
  Error,
  ProductRequest,
  unknown
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: ProductRequest) => createProduct(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: productsKeys.all })
    },
  })
}

/**
 * Mutation hook for updating an administrator product.
 * @returns Mutation result for an identifier and product request
 */
export function useUpdateProduct(): UseMutationResult<
  ProductResponse,
  Error,
  { id: number; body: ProductRequest },
  unknown
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: ProductRequest }) =>
      updateProduct(id, body),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: productsKeys.all })
      void queryClient.invalidateQueries({
        queryKey: productsKeys.detail(variables.id),
      })
    },
  })
}

/**
 * Mutation hook for deleting an administrator product.
 * @returns Mutation result for a numeric product identifier
 */
export function useDeleteProduct(): UseMutationResult<void, Error, number, unknown> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteProduct(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: productsKeys.all })
    },
  })
}
