/**
 * RoleFormDialog: dialog for creating or editing a role.
 *
 * WHY a single dialog for both create and edit?
 * The only difference between the two operations is the HTTP method (POST vs
 * PUT) and whether the form is pre-filled. A single dialog with a nullable
 * `role` prop handles both cases, reducing component count and keeping the
 * submit logic in one place.
 */

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useCreateRole, useUpdateRole } from '../api/useRoleMutations'
import type { RoleResponse } from '../types'
import type { AppError } from '@/types/api'

/** Zod schema: role_name is required and must not be blank. */
const schema = z.object({
  role_name: z.string().trim().min(1, 'Role name is required'),
})

type FormValues = z.infer<typeof schema>

/** Props for RoleFormDialog. */
interface RoleFormDialogProps {
  /** Whether the dialog is open. */
  open: boolean
  /** Called when the dialog should close. */
  onClose: () => void
  /**
   * The role to edit, or null to create a new one.
   * When null, the dialog is in create mode.
   */
  role: RoleResponse | null
}

/**
 * Controlled dialog for creating a new role or editing an existing one.
 * Discriminates between create and edit mode via the `role` prop.
 *
 * @param props - RoleFormDialogProps
 * @returns Dialog component
 */
export function RoleFormDialog({ open, onClose, role }: RoleFormDialogProps): JSX.Element {
  // Two separate mutation hooks; the active one depends on the mode
  const createMutation = useCreateRole()
  const updateMutation = useUpdateRole()

  // Derive a single pending flag regardless of which mutation is active
  const isPending = createMutation.isPending || updateMutation.isPending

  const isEditMode = role !== null

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { role_name: '' },
  })

  // Pre-fill form when editing an existing role
  useEffect(() => {
    form.reset({ role_name: role?.role_name ?? '' })
  }, [role, form])

  function handleClose(): void {
    form.reset()
    createMutation.reset()
    updateMutation.reset()
    onClose()
  }

  function onSubmit(values: FormValues): void {
    const handleError = (err: unknown): void => {
      const appErr = err as AppError
      if (appErr.kind === 'VALIDATION' && appErr.fieldErrors) {
        Object.entries(appErr.fieldErrors).forEach(([field, message]) => {
          form.setError(field as keyof FormValues, { message })
        })
      } else {
        form.setError('root', { message: appErr.message })
      }
    }

    if (isEditMode) {
      updateMutation.mutate(
        { id: role.id, body: values },
        { onSuccess: () => handleClose(), onError: handleError },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => handleClose(),
        onError: handleError,
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditMode ? 'Edit role' : 'Create role'}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="role_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Role name</FormLabel>
                  <FormControl>
                    <Input className="w-full" placeholder="e.g. MANAGER" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {form.formState.errors.root && (
              <p className="text-sm text-destructive">{form.formState.errors.root.message}</p>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? 'Saving...' : isEditMode ? 'Save changes' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
