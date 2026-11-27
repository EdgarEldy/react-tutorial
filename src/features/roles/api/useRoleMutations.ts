/**
 * TanStack Query mutation hooks for the roles feature.
 *
 * WHY invalidate rolesKeys.all instead of individual list keys?
 * After a create or delete, the total number of roles changes, which may
 * affect the total page count. Invalidating all roles queries ensures the
 * pagination footer recalculates correctly without us having to know which
 * specific pages are cached.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  createRole,
  updateRole,
  deleteRole,
  updateRolePermissions,
} from './roles.service'
import { rolesKeys } from './useRoles'
import type { RoleRequest, UpdateRolePermissionsRequest } from '../types'

/**
 * Mutation hook for creating a new role.
 * On success, invalidates the entire roles cache so the new row appears.
 *
 * @returns useMutation result with mutate(body)
 */
export function useCreateRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: RoleRequest) => createRole(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: rolesKeys.all })
    },
  })
}

/**
 * Mutation hook for updating a role's name.
 *
 * @returns useMutation result with mutate({ id, body })
 */
export function useUpdateRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: RoleRequest }) =>
      updateRole(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: rolesKeys.all })
    },
  })
}

/**
 * Mutation hook for deleting a role.
 * The 422 error (role still assigned to users) is propagated to the caller
 * so the page can show the backend message without removing the row.
 *
 * @returns useMutation result with mutate(id)
 */
export function useDeleteRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteRole(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: rolesKeys.all })
    },
  })
}

/**
 * Mutation hook for updating role permissions via a diff payload.
 * On success, invalidates the roles cache so the permissions column refreshes.
 *
 * @returns useMutation result with mutate({ roleId, body })
 */
export function useUpdateRolePermissions() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      roleId,
      body,
    }: {
      roleId: number
      body: UpdateRolePermissionsRequest
    }) => updateRolePermissions(roleId, body),
    onSuccess: () => {
      // Invalidate the roles list so the permissions count column refreshes
      void queryClient.invalidateQueries({ queryKey: rolesKeys.all })
    },
  })
}
