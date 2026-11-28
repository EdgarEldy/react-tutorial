/**
 * TanStack Query mutation hooks for customer writes.
 * WHY: Shared invalidation ensures customer lists and detail views refresh after create, edit, or delete.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { UseMutationResult } from '@tanstack/react-query'
import type { CustomerRequest, CustomerResponse } from '../types'
import { create, remove, update } from './customers.service'
import { customersKeys } from './useCustomers'

/**
 * Mutation hook for creating a customer.
 * @returns Mutation result for a customer request
 */
export function useCreateCustomer(): UseMutationResult<
  CustomerResponse,
  Error,
  CustomerRequest,
  unknown
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CustomerRequest) => create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: customersKeys.all })
    },
  })
}

/**
 * Mutation hook for updating a customer.
 * @returns Mutation result for an identifier and customer request
 */
export function useUpdateCustomer(): UseMutationResult<
  CustomerResponse,
  Error,
  { id: number; body: CustomerRequest },
  unknown
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: CustomerRequest }) =>
      update(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: customersKeys.all })
    },
  })
}

/**
 * Mutation hook for deleting a customer.
 * @returns Mutation result for a numeric customer identifier
 */
export function useDeleteCustomer(): UseMutationResult<void, Error, number, unknown> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: customersKeys.all })
    },
  })
}
