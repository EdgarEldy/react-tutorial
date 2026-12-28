/**
 * RolesPage: paginated table of roles with create/edit/delete and
 * permission-assignment actions.
 *
 * WHY show a 422 error inline in the row instead of a toast?
 * When an admin tries to delete a role that is still assigned to users, the
 * backend returns 422 with a descriptive message. Showing that message next to
 * the row that caused it is more helpful than a generic toast: the admin can
 * immediately see which role triggered the error and why.
 */

import { Fragment, useState } from 'react'
import { MoreHorizontal, Pencil, Shield, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { usePagination } from '@/hooks/usePagination'
import { useClampPage } from '@/hooks/useClampPage'
import { useRoles } from '../api/useRoles'
import { useDeleteRole } from '../api/useRoleMutations'
import { RoleFormDialog } from '../dialogs/RoleFormDialog'
import { ManagePermissionsDialog } from '../dialogs/ManagePermissionsDialog'
import type { RoleResponse } from '../types'
import { toast } from '@/lib/toast'
import type { AppError } from '@/types/api'

/**
 * Administration page for managing roles and their permission assignments.
 * Accessible to ADMIN role only via the router's RoleRoute wrapper.
 *
 * @returns RolesPage component
 */
export function RolesPage(): JSX.Element {
  const { params, page, setPage } = usePagination({ defaultSize: 10 })
  const { data, isLoading, isError, error, refetch } = useRoles(params)

  const [formRole, setFormRole] = useState<RoleResponse | null | undefined>(undefined)
  const [permRole, setPermRole] = useState<RoleResponse | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<RoleResponse | null>(null)
  const [rowError, setRowError] = useState<{ id: number; message: string } | null>(null)

  const deleteMutation = useDeleteRole()

  // undefined means dialog closed; null means open in create mode
  const isFormOpen = formRole !== undefined

  function handleDelete(): void {
    if (!deleteTarget) return
    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => {
        setDeleteTarget(null)
        toast.success('Role deleted.')
      },
      onError: (err) => {
        // Cast through unknown: Axios interceptor always throws AppError
        const appErr = err as unknown as AppError
        setDeleteTarget(null)
        setRowError({ id: deleteTarget.id, message: appErr.message })
      },
    })
  }

  const roles = data?.content ?? []
  const totalPages = data?.totalPages ?? 0
  useClampPage(page, data?.totalPages, setPage)

  return (
    <div className="p-6">
      <PageHeader
        title="Roles"
        description="Manage roles and their permission assignments."
        actions={
          <Button size="sm" onClick={() => setFormRole(null)}>
            Create role
          </Button>
        }
      />

      {isLoading && <LoadingSpinner />}
      {isError && <ErrorBanner error={error} onRetry={() => void refetch()} />}

      {!isLoading && !isError && roles.length === 0 && (
        <EmptyState
          title="No roles found"
          description="Create the first role to get started."
          action={<Button size="sm" onClick={() => setFormRole(null)}>Create role</Button>}
        />
      )}

      {!isLoading && !isError && roles.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Role name</th>
                  <th className="px-4 py-3 text-left font-medium">Permissions</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {roles.map((role) => {
                  const thisRowError = rowError?.id === role.id ? rowError.message : null
                  return (
                    <Fragment key={role.id}>
                      <tr key={role.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">{role.role_name}</td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {role.permissions.length > 0
                            ? role.permissions.map((p) => `${p.resource}:${p.action}`).join(', ')
                            : 'None'
                          }
                        </td>
                        <td className="px-4 py-3 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                                <span className="sr-only">Open menu</span>
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setFormRole(role)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => setPermRole(role)}>
                                <Shield className="mr-2 h-4 w-4" />
                                Manage permissions
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => { setRowError(null); setDeleteTarget(role) }}
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                      {thisRowError && (
                        <tr key={`${role.id}-err`}>
                          <td colSpan={3} className="px-4 pb-2 text-sm text-destructive">
                            {thisRowError}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Page {page + 1} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Previous
                </Button>
                <Button size="sm" variant="outline" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* RoleFormDialog: undefined = closed, null = create mode, object = edit mode */}
      <RoleFormDialog
        open={isFormOpen}
        onClose={() => setFormRole(undefined)}
        role={formRole ?? null}
      />

      {/* key remounts the dialog on each role so lazy useState re-initializes */}
      <ManagePermissionsDialog
        key={permRole?.id ?? 'no-role'}
        open={permRole !== null}
        onClose={() => setPermRole(null)}
        role={permRole}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete role"
        description={`Delete role "${deleteTarget?.role_name}"? This cannot be undone.`}
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
      />
    </div>
  )
}
