/**
 * ManageRolesDialog -- checkbox list for assigning roles to a user.
 *
 * WHY a diff-based save instead of sending the full role set?
 * The backend PATCH /users/{id}/roles accepts only the changes: add (new ids)
 * and remove (revoked ids). The dialog computes the diff by comparing the
 * original set with the final checked set. This avoids a race condition where
 * two admins editing the same user concurrently would each overwrite the other's
 * changes if the full list were sent.
 *
 * WHY disable Save when nothing changed?
 * Sending an empty diff ({}) returns a 400 from the backend. Disabling the
 * button when add and remove are both empty prevents that error while also
 * giving the admin clear visual feedback that they have not made any changes.
 */

import { useState, useEffect } from 'react'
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
import { useUser } from '../api/useUsers'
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
 *
 * @param props - ManageRolesDialogProps
 * @returns Dialog component
 */
export function ManageRolesDialog({ open, onClose, user }: ManageRolesDialogProps): JSX.Element {
  // Load full user detail (with current roles) when the dialog is open
  const { data: userDetail, isLoading: isLoadingUser } = useUser(open ? user?.id : undefined)

  // Load all available roles for the checkbox list
  const { data: allRoles, isLoading: isLoadingRoles, isError: isRolesError, error: rolesError } = useAllRoles()

  const mutation = useUpdateUserRoles()

  // Track which role ids are currently checked
  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set())
  const [mutationError, setMutationError] = useState<string | null>(null)

  // Sync checkboxes to the user's current roles when data loads
  useEffect(() => {
    if (userDetail) {
      setCheckedIds(new Set(userDetail.roles.map((r) => r.id)))
    }
  }, [userDetail])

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
    const original = new Set(userDetail?.roles.map((r) => r.id) ?? [])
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
          const appErr = err as AppError
          setMutationError(appErr.message)
        },
      },
    )
  }

  const isLoading = isLoadingUser || isLoadingRoles

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Manage roles{user ? ` — ${user.username}` : ''}
          </DialogTitle>
        </DialogHeader>

        {isLoading && <LoadingSpinner />}

        {isRolesError && (
          <ErrorBanner error={rolesError} />
        )}

        {!isLoading && !isRolesError && allRoles && (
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
