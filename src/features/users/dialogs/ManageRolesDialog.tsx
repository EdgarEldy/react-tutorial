/**
 * ManageRolesDialog: checkbox list for assigning roles to a user.
 *
 * WHY a diff-based save instead of sending the full role set?
 * The backend PATCH /users/{id}/roles accepts only the changes: add (new ids)
 * and remove (revoked ids). The dialog computes the diff by comparing the
 * original set with the final checked set. This avoids a race condition where
 * two admins editing the same user concurrently would each overwrite the other's
 * changes if the full list were sent.
 *
 * WHY no useEffect to sync checkedIds from userDetail?
 * Calling setState inside a useEffect body triggers the react-hooks/set-state-in-effect
 * lint rule (eslint-plugin-react-hooks v7+). The recommended fix is to use the
 * React "key" technique: the parent passes key={user?.id} so the dialog remounts
 * with fresh state each time a different user is selected. The lazy useState
 * initializer then reads directly from the user prop on mount.
 *
 * WHY no useUser(id) fetch?
 * GET /api/v1/users (list endpoint) returns UserResponse including the roles
 * array, so the user prop passed from UsersPage already contains current
 * assignments. A separate detail fetch is unnecessary.
 */

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { useUpdateUserRoles } from '../api/useUserMutations'
import { useAllRoles } from '@/features/roles/api/useRoles'
import type { UserResponse } from '../types'
import type { AppError } from '@/types/api'

/** Props for ManageRolesDialog. */
interface ManageRolesDialogProps {
  /** Whether the dialog is open. */
  open: boolean
  /** Called when the dialog should close. */
  onClose: () => void
  /** The user whose roles are being managed; null when no user is selected. */
  user: UserResponse | null
}

/**
 * Dialog that shows all available roles as checkboxes, pre-checked for the
 * user's current assignments. Save sends only the diff to the backend.
 * The parent must pass key={user?.id} to reset state when the user changes.
 *
 * @param props - ManageRolesDialogProps
 * @returns Dialog component
 */
export function ManageRolesDialog({ open, onClose, user }: ManageRolesDialogProps): JSX.Element {
  const { data: allRoles, isLoading, isError, error } = useAllRoles()
  const mutation = useUpdateUserRoles()

  // Initialize from user.roles directly; parent uses key prop to remount on user change
  const [checkedIds, setCheckedIds] = useState<Set<number>>(
    () => new Set(user?.roles.map((r) => r.id) ?? []),
  )
  const [mutationError, setMutationError] = useState<string | null>(null)

  function handleClose(): void {
    setMutationError(null)
    mutation.reset()
    onClose()
  }

  function toggleRole(id: number): void {
    setCheckedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  function computeDiff(): { add: number[]; remove: number[] } {
    const original = new Set(user?.roles.map((r) => r.id) ?? [])
    const add: number[] = []
    const remove: number[] = []

    for (const id of checkedIds) {
      if (!original.has(id)) add.push(id)
    }
    for (const id of original) {
      if (!checkedIds.has(id)) remove.push(id)
    }
    return { add, remove }
  }

  const diff = computeDiff()
  // Save is disabled when there are no changes (empty diff would return 400)
  const hasChanges = diff.add.length > 0 || diff.remove.length > 0

  function handleSave(): void {
    if (!user || !hasChanges) return
    setMutationError(null)

    // Send only non-empty arrays to avoid server-side 400 on empty lists
    const body: { add?: number[]; remove?: number[] } = {}
    if (diff.add.length > 0) body.add = diff.add
    if (diff.remove.length > 0) body.remove = diff.remove

    mutation.mutate(
      { id: user.id, body },
      {
        onSuccess: () => handleClose(),
        onError: (err) => {
          // Cast through unknown: Axios interceptor always throws AppError
          const appErr = err as unknown as AppError
          setMutationError(appErr.message)
        },
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Manage roles{user ? ` — ${user.username}` : ''}
          </DialogTitle>
        </DialogHeader>

        {isLoading && <LoadingSpinner />}
        {isError && <ErrorBanner error={error} />}

        {!isLoading && !isError && allRoles && (
          <div className="max-h-72 space-y-2 overflow-y-auto py-2">
            {allRoles.length === 0 && (
              <p className="text-sm text-muted-foreground">No roles available.</p>
            )}
            {allRoles.map((role) => (
              <label key={role.id} className="flex cursor-pointer items-center gap-3 rounded p-2 hover:bg-muted">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-input accent-primary"
                  checked={checkedIds.has(role.id)}
                  onChange={() => toggleRole(role.id)}
                />
                <span className="text-sm font-medium">{role.role_name}</span>
                {role.permissions.length > 0 && (
                  <span className="ml-auto text-xs text-muted-foreground">
                    {role.permissions.length} permission{role.permissions.length !== 1 ? 's' : ''}
                  </span>
                )}
              </label>
            ))}
          </div>
        )}

        {mutationError && (
          <p className="text-sm text-destructive">{mutationError}</p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!hasChanges || mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
