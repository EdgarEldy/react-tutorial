/**
 * TanStack Query mutation hooks for the permissions feature.
 *
 * WHY only create and delete? No update?
 * The API contract defines no PUT for permissions. A permission is identified
 * by its resource + action pair; updating those would change the permission's
 * identity, so the backend requires delete and recreate instead.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createPermission, deletePermission } from './permissions.service'
import { permissionsKeys } from './usePermissions'
import type { PermissionRequest } from '../types'

/**
 * Mutation hook for creating a new permission.
 * Invalidates the entire permissions cache on success.
 *
 * @returns useMutation result with mutate(body)
 */
export function useCreatePermission() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: PermissionRequest) => createPermission(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: permissionsKeys.all })
    },
  })
}

/**
 * Mutation hook for deleting a permission.
 * The 422 error (permission still assigned to a role) is propagated to the
 * caller so the PermissionsPage can display the backend message in the row.
 *
 * @returns useMutation result with mutate(id)
 */
export function useDeletePermission() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deletePermission(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: permissionsKeys.all })
    },
  })
}
