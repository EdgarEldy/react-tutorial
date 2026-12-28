/**
 * UsersPage: paginated table of all user accounts with RBAC admin actions.
 *
 * WHY disable lock/unlock/delete for the current user's own row?
 * An admin who locks or deletes their own account would be locked out of the
 * system with no way to recover (no other admin present). The backend also
 * returns 422 on lock-self, but disabling the UI action provides earlier
 * feedback without an unnecessary network round-trip.
 *
 * The page has three explicit states: loading (spinner), error (banner + retry)
 * and data/empty, as required by the README conventions.
 */

import { Fragment, useState } from 'react'
import { MoreHorizontal, Pencil, Shield, Lock, Unlock, Trash2 } from 'lucide-react'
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
import { useAuth } from '@/hooks/useAuth'
import { usePagination } from '@/hooks/usePagination'
import { useClampPage } from '@/hooks/useClampPage'
import { useUsers } from '../api/useUsers'
import { useDeleteUser, useLockUser, useUnlockUser } from '../api/useUserMutations'
import { EditUserDialog } from '../dialogs/EditUserDialog'
import { ManageRolesDialog } from '../dialogs/ManageRolesDialog'
import type { UserResponse } from '../types'
import { toast } from '@/lib/toast'
import type { AppError } from '@/types/api'

/**
 * Administration page for managing user accounts.
 * Accessible to ADMIN role only (enforced by the router's RoleRoute wrapper).
 *
 * @returns UsersPage component
 */
export function UsersPage(): JSX.Element {
  const { currentUser, claims } = useAuth()
  const { params, page, setPage } = usePagination({ defaultSize: 10 })
  const { data, isLoading, isError, error, refetch } = useUsers(params)

  // Dialog state
  const [editUser, setEditUser] = useState<UserResponse | null>(null)
  const [rolesUser, setRolesUser] = useState<UserResponse | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<UserResponse | null>(null)

  // Inline error message shown next to the row (422 on lock/delete)
  const [rowError, setRowError] = useState<{ id: number; message: string } | null>(null)

  const deleteMutation = useDeleteUser()
  const lockMutation = useLockUser()
  const unlockMutation = useUnlockUser()

  function handleDelete(): void {
    if (!deleteTarget) return
    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => {
        setDeleteTarget(null)
        toast.success('User deleted.')
      },
      onError: (err) => {
        // Cast through unknown: Axios interceptor always throws AppError
        const appErr = err as unknown as AppError
        setDeleteTarget(null)
        setRowError({ id: deleteTarget.id, message: appErr.message })
      },
    })
  }

  function handleLockToggle(user: UserResponse): void {
    setRowError(null)
    const action = user.account_locked ? unlockMutation : lockMutation
    action.mutate(user.id, {
      onSuccess: () => {
        toast.success(user.account_locked ? 'User unlocked.' : 'User locked.')
      },
      onError: (err) => {
        // Cast through unknown: Axios interceptor always throws AppError
        const appErr = err as unknown as AppError
        setRowError({ id: user.id, message: appErr.message })
      },
    })
  }

  const users = data?.content ?? []
  const totalPages = data?.totalPages ?? 0
  useClampPage(page, data?.totalPages, setPage)

  return (
    <div className="p-6">
      <PageHeader
        title="Users"
        description="Manage user accounts and role assignments."
        actions={
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Refresh
          </Button>
        }
      />

      {isLoading && <LoadingSpinner />}

      {isError && <ErrorBanner error={error} onRetry={() => void refetch()} />}

      {!isLoading && !isError && users.length === 0 && (
        <EmptyState title="No users found" description="No user accounts exist yet." />
      )}

      {!isLoading && !isError && users.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Username</th>
                  <th className="px-4 py-3 text-left font-medium">Email</th>
                  <th className="px-4 py-3 text-left font-medium">Roles</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {users.map((user) => {
                  // Check if this row belongs to the currently authenticated admin
                  // the token subject still identifies the admin while the profile is loading
                  const isSelf =
                    user.id === currentUser?.id || user.username === claims?.sub || user.email === claims?.sub
                  const thisRowError = rowError?.id === user.id ? rowError.message : null

                  return (
                    <Fragment key={user.id}>
                      <tr key={user.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">{user.username}</td>
                        <td className="px-4 py-3 text-muted-foreground">{user.email}</td>
                        <td className="px-4 py-3">
                          {user.roles.length > 0
                            ? user.roles.map((r) => r.role_name).join(', ')
                            : <span className="text-muted-foreground">None</span>
                          }
                        </td>
                        <td className="px-4 py-3">
                          <span className={
                            user.account_locked
                              ? 'text-destructive'
                              : user.enabled
                              ? 'text-green-600 dark:text-green-400'
                              : 'text-muted-foreground'
                          }>
                            {user.account_locked ? 'Locked' : user.enabled ? 'Active' : 'Disabled'}
                          </span>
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
                              <DropdownMenuItem onClick={() => setEditUser(user)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => setRolesUser(user)}>
                                <Shield className="mr-2 h-4 w-4" />
                                Manage roles
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                // Disable lock/unlock on own row to prevent self-lockout
                                disabled={isSelf}
                                onClick={() => handleLockToggle(user)}
                              >
                                {user.account_locked
                                  ? <><Unlock className="mr-2 h-4 w-4" />Unlock</>
                                  : <><Lock className="mr-2 h-4 w-4" />Lock</>
                                }
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                // Disable delete on own row
                                disabled={isSelf}
                                className="text-destructive focus:text-destructive"
                                onClick={() => setDeleteTarget(user)}
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                      {thisRowError && (
                        <tr key={`${user.id}-err`}>
                          <td colSpan={5} className="px-4 pb-2 text-sm text-destructive">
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

          {/* Pagination controls */}
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Page {page + 1} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Shared dialog instances mounted once; parent controls open state */}
      <EditUserDialog
        open={editUser !== null}
        onClose={() => setEditUser(null)}
        user={editUser}
      />

      {/* key remounts the dialog on each user so lazy useState re-initializes */}
      <ManageRolesDialog
        key={rolesUser?.id ?? 'no-user'}
        open={rolesUser !== null}
        onClose={() => setRolesUser(null)}
        user={rolesUser}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete user"
        description={`Delete "${deleteTarget?.username}"? This action cannot be undone.`}
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
      />
    </div>
  )
}
