/**
 * PermissionsPage: paginated table of permissions with create and delete actions.
 *
 * WHY no edit action?
 * The API contract defines no PUT for permissions. A permission's identity is
 * its resource + action pair; the UI only offers create and delete, leaving the
 * admin to delete and recreate when a name needs to change.
 *
 * The combined RESOURCE:ACTION display is a UI convenience that mirrors how
 * permissions appear in the JWT claims, making it easier for admins to match
 * what they see in this table to what they see in a decoded token.
 */

import { Fragment, useState } from 'react'
import { MoreHorizontal, Trash2 } from 'lucide-react'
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
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { usePagination } from '@/hooks/usePagination'
import { useClampPage } from '@/hooks/useClampPage'
import { usePermissions } from '../api/usePermissions'
import { useDeletePermission } from '../api/usePermissionMutations'
import { PermissionFormDialog } from '../dialogs/PermissionFormDialog'
import type { PermissionResponse } from '../types'
import { toast } from '@/lib/toast'
import type { AppError } from '@/types/api'

/**
 * Administration page for managing individual RESOURCE:ACTION permissions.
 * Accessible to ADMIN role only via the router's RoleRoute wrapper.
 *
 * @returns PermissionsPage component
 */
export function PermissionsPage(): JSX.Element {
  const { params, page, setPage } = usePagination({ defaultSize: 20 })
  const { data, isLoading, isError, error, refetch } = usePermissions(params)

  const [createOpen, setCreateOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<PermissionResponse | null>(null)
  const [rowError, setRowError] = useState<{ id: number; message: string } | null>(null)

  const deleteMutation = useDeletePermission()

  function handleDelete(): void {
    if (!deleteTarget) return
    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => {
        setDeleteTarget(null)
        toast.success('Permission deleted.')
      },
      onError: (err) => {
        // Cast through unknown: Axios interceptor always throws AppError
        const appErr = err as unknown as AppError
        setDeleteTarget(null)
        setRowError({ id: deleteTarget.id, message: appErr.message })
      },
    })
  }

  const permissions = data?.content ?? []
  const totalPages = data?.totalPages ?? 0
  useClampPage(page, data?.totalPages, setPage)

  return (
    <div className="p-6">
      <PageHeader
        title="Permissions"
        description="Manage RESOURCE:ACTION permissions assigned to roles."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            Create permission
          </Button>
        }
      />

      {isLoading && <LoadingSpinner />}
      {isError && <ErrorBanner error={error} onRetry={() => void refetch()} />}

      {!isLoading && !isError && permissions.length === 0 && (
        <EmptyState
          title="No permissions found"
          description="Create the first permission to assign it to a role."
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              Create permission
            </Button>
          }
        />
      )}

      {!isLoading && !isError && permissions.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Resource</th>
                  <th className="px-4 py-3 text-left font-medium">Action</th>
                  <th className="px-4 py-3 text-left font-medium">Combined</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {permissions.map((perm) => {
                  const thisRowError = rowError?.id === perm.id ? rowError.message : null
                  return (
                    <Fragment key={perm.id}>
                      <tr key={perm.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3">{perm.resource}</td>
                        <td className="px-4 py-3">{perm.action}</td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                          {/* Combined display mirrors the JWT claim format */}
                          {perm.resource}:{perm.action}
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
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => { setRowError(null); setDeleteTarget(perm) }}
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                      {thisRowError && (
                        <tr key={`${perm.id}-err`}>
                          <td colSpan={4} className="px-4 pb-2 text-sm text-destructive">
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

      <PermissionFormDialog open={createOpen} onClose={() => setCreateOpen(false)} />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete permission"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.resource}:${deleteTarget.action}"? Roles using it must be updated.`
            : 'Delete this permission?'
        }
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
      />
    </div>
  )
}
