/**
 * TanStack Query mutation hooks for the users feature.
 *
 * WHY useMutation for writes instead of calling the service directly?
 * useMutation provides isPending (disable submit buttons), onSuccess (invalidate
 * cache, close dialog) and onError (surface AppError to the UI) in a consistent,
 * lifecycle-aware way. It also prevents double-submission when React re-renders
 * during the in-flight request.
 *
 * Cache invalidation strategy: every successful write invalidates the users
 * list so the table always shows fresh data. Detail-level mutations additionally
 * invalidate the specific user's cache entry.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  updateUser,
  deleteUser,
  lockUser,
  unlockUser,
  updateUserRoles,
} from './users.service'
import { usersKeys } from './useUsers'
import type { UpdateProfileRequest, UpdateUserRolesRequest } from '../types'

/**
 * Mutation hook for updating a user's username and/or email.
 * On 422 (BUSINESS_RULE), the caller's onError callback shows the backend
 * message inline in the dialog.
 *
 * @returns useMutation result with mutate({ id, body })
 */
export function useUpdateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateProfileRequest }) =>
      updateUser(id, body),
    onSuccess: (data) => {
      // Invalidate list to reflect the changed username/email in the table
      void queryClient.invalidateQueries({ queryKey: usersKeys.all })
      // Update the specific user's cached entry immediately with fresh data
      queryClient.setQueryData(usersKeys.detail(data.id), data)
    },
  })
}

/**
 * Mutation hook for permanently deleting a user.
 * The caller shows a ConfirmDialog before invoking mutate.
 *
 * @returns useMutation result with mutate(id)
 */
export function useDeleteUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteUser(id),
    onSuccess: () => {
      // Invalidate the whole list; the deleted row will disappear on refetch
      void queryClient.invalidateQueries({ queryKey: usersKeys.all })
    },
  })
}

/**
 * Mutation hook for locking a user account.
 * Returns 422 when the current admin tries to lock their own account.
 *
 * @returns useMutation result with mutate(id)
 */
export function useLockUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => lockUser(id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: usersKeys.all })
      queryClient.setQueryData(usersKeys.detail(data.id), data)
    },
  })
}

/**
 * Mutation hook for unlocking a previously locked user account.
 *
 * @returns useMutation result with mutate(id)
 */
export function useUnlockUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => unlockUser(id),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: usersKeys.all })
      queryClient.setQueryData(usersKeys.detail(data.id), data)
    },
  })
}

/**
 * Mutation hook for updating a user's role assignments via a diff payload.
 * The dialog computes add/remove from the checkbox diff before calling mutate.
 *
 * @returns useMutation result with mutate({ id, body })
 */
export function useUpdateUserRoles() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateUserRolesRequest }) =>
      updateUserRoles(id, body),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: usersKeys.all })
      // Update the specific user cache so ManageRolesDialog shows fresh roles
      queryClient.setQueryData(usersKeys.detail(data.id), data)
    },
  })
}
