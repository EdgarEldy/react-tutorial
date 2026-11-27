/**
 * TanStack Query mutation hooks for category writes.
 * WHY: Create, edit, and delete share cache invalidation so all category views refresh after success.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { UseMutationResult } from '@tanstack/react-query'
import { createCategory, deleteCategory, updateCategory } from './categories.service'
import { categoriesKeys } from './useCategories'
import type { CategoryRequest, CategoryResponse } from '../types'

/**
 * Mutation hook for creating a category.
 * @returns Mutation result for a category request
 */
export function useCreateCategory(): UseMutationResult<CategoryResponse, Error, CategoryRequest, unknown> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CategoryRequest) => createCategory(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: categoriesKeys.all })
    },
  })
}

/**
 * Mutation hook for updating a category.
 * @returns Mutation result for an identifier and category request
 */
export function useUpdateCategory(): UseMutationResult<
  CategoryResponse,
  Error,
  { id: number; body: CategoryRequest },
  unknown
> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: CategoryRequest }) =>
      updateCategory(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: categoriesKeys.all })
    },
  })
}

/**
 * Mutation hook for deleting a category.
 * @returns Mutation result for a numeric category identifier
 */
export function useDeleteCategory(): UseMutationResult<void, Error, number, unknown> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteCategory(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: categoriesKeys.all })
    },
  })
}
