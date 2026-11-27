/**
 * ManagePermissionsDialog: checkbox list for assigning permissions to a role.
 *
 * WHY a diff-based save identical to ManageRolesDialog?
 * The backend PATCH /roles/{roleId}/permissions accepts the same add/remove
 * pattern as PATCH /users/{id}/roles. The same diff logic protects against
 * concurrent edits and prevents the 400 from an empty payload.
 *
 * WHY no useEffect to sync checkedIds?
 * eslint-plugin-react-hooks v7 added the set-state-in-effect rule. The fix is
 * the React "key" technique: the parent passes key={role?.id} to remount this
 * component when the target role changes. The lazy useState initializer reads
 * from role.permissions on mount without needing an effect.
 *
 * WHY group permissions by resource?
 * A flat list of twenty permissions is hard to scan. Grouping by resource
 * (PRODUCT: READ, WRITE; ORDER: READ, etc.) lets the admin find the right
 * permission at a glance without scrolling through an unsorted list.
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
import { useUpdateRolePermissions } from '../api/useRoleMutations'
import { useAllPermissions } from '@/features/permissions/api/usePermissions'
import type { RoleResponse, PermissionResponse } from '../types'
import type { AppError } from '@/types/api'

/** Props for ManagePermissionsDialog. */
interface ManagePermissionsDialogProps {
  /** Whether the dialog is open. */
  open: boolean
  /** Called when the dialog should close. */
  onClose: () => void
  /** The role whose permissions are being managed; null when nothing is selected. */
  role: RoleResponse | null
}

/**
 * Group an array of permissions by their resource field.
 *
 * @param perms - Flat array of permissions
 * @returns Map from resource name to its permissions
 */
function groupByResource(perms: PermissionResponse[]): Map<string, PermissionResponse[]> {
  const map = new Map<string, PermissionResponse[]>()
  for (const p of perms) {
    const group = map.get(p.resource) ?? []
    group.push(p)
    map.set(p.resource, group)
  }
  return map
}

/**
 * Dialog that shows all available permissions grouped by resource as checkboxes,
 * pre-checked for the role's current assignments. Save sends only the diff.
 * The parent must pass key={role?.id} to reset state when the role changes.
 *
 * @param props - ManagePermissionsDialogProps
 * @returns Dialog component
 */
export function ManagePermissionsDialog({
  open,
  onClose,
  role,
}: ManagePermissionsDialogProps): JSX.Element {
  const { data: allPermissions, isLoading, isError, error } = useAllPermissions()
  const mutation = useUpdateRolePermissions()

  // Initialize from role.permissions on mount; key prop remounts on role change
  const [checkedIds, setCheckedIds] = useState<Set<number>>(
    () => new Set(role?.permissions.map((p) => p.id) ?? []),
  )
  const [mutationError, setMutationError] = useState<string | null>(null)

  function handleClose(): void {
    setMutationError(null)
    mutation.reset()
    onClose()
  }

  function togglePermission(id: number): void {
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
    const original = new Set(role?.permissions.map((p) => p.id) ?? [])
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
  const hasChanges = diff.add.length > 0 || diff.remove.length > 0

  function handleSave(): void {
    if (!role || !hasChanges) return
    setMutationError(null)

    const body: { add?: number[]; remove?: number[] } = {}
    if (diff.add.length > 0) body.add = diff.add
    if (diff.remove.length > 0) body.remove = diff.remove

    mutation.mutate(
      { roleId: role.id, body },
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

  // Explicit type on empty fallback so perm iteration below is correctly typed
  const grouped = allPermissions ? groupByResource(allPermissions) : new Map<string, PermissionResponse[]>()

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            Manage permissions{role ? ` — ${role.role_name}` : ''}
          </DialogTitle>
        </DialogHeader>

        {isLoading && <LoadingSpinner />}
        {isError && <ErrorBanner error={error} />}

        {!isLoading && !isError && (
          <div className="max-h-96 overflow-y-auto space-y-4 py-2">
            {grouped.size === 0 && (
              <p className="text-sm text-muted-foreground">No permissions available.</p>
            )}
            {Array.from(grouped.entries()).map(([resource, perms]) => (
              <div key={resource}>
                {/* Resource group heading */}
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {resource}
                </p>
                <div className="space-y-1">
                  {perms.map((perm) => (
                    <label
                      key={perm.id}
                      className="flex cursor-pointer items-center gap-3 rounded p-2 hover:bg-muted"
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-input accent-primary"
                        checked={checkedIds.has(perm.id)}
                        onChange={() => togglePermission(perm.id)}
                      />
                      <span className="text-sm">
                        {/* Combined RESOURCE:ACTION display for clarity */}
                        {perm.resource}:{perm.action}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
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
