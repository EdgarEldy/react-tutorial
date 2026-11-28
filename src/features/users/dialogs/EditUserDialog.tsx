/**
 * EditUserDialog: dialog for updating a user's username and/or email.
 *
 * WHY a separate dialog component instead of inline form?
 * The UsersPage table has many rows; embedding a form in every row is wasteful.
 * A single dialog instance is shared: the parent opens it and passes the target
 * user. This follows the controlled-dialog pattern used throughout the project.
 *
 * Error handling:
 * - 400 (VALIDATION): fieldErrors are mapped onto form fields via setError.
 * - 422 (BUSINESS_RULE): backend message is shown as a form-level error.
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
import { useUpdateUser } from '../api/useUserMutations'
import type { UserResponse } from '../types'
import type { AppError } from '@/types/api'

/** Zod schema: both fields are optional but must be valid when provided. */
const schema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters').max(50).optional().or(z.literal('')),
  email: z.string().email('Must be a valid email').optional().or(z.literal('')),
})

type FormValues = z.infer<typeof schema>

/** Props for EditUserDialog. */
interface EditUserDialogProps {
  /** Whether the dialog is open. */
  open: boolean
  /** Called when the dialog should close. */
  onClose: () => void
  /** The user to edit; null when no user is selected. */
  user: UserResponse | null
}

/**
 * Controlled dialog that lets an admin update a user's username and/or email.
 * Pre-fills form fields from the selected user and handles 400/422 errors.
 *
 * @param props - EditUserDialogProps
 * @returns Dialog component
 */
export function EditUserDialog({ open, onClose, user }: EditUserDialogProps): JSX.Element {
  const mutation = useUpdateUser()

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { username: '', email: '' },
  })

  // Sync form values when the target user changes (dialog re-used for different rows)
  useEffect(() => {
    if (user) {
      form.reset({ username: user.username, email: user.email })
    }
  }, [user, form])

  function handleClose(): void {
    form.reset()
    mutation.reset()
    onClose()
  }

  function onSubmit(values: FormValues): void {
    if (!user) return

    // Build only the fields that actually changed to avoid a no-op PUT
    const body: { username?: string; email?: string } = {}
    if (values.username && values.username !== user.username) body.username = values.username
    if (values.email && values.email !== user.email) body.email = values.email

    mutation.mutate(
      { id: user.id, body },
      {
        onSuccess: () => handleClose(),
        onError: (err) => {
          // Cast through unknown: the Axios interceptor always throws AppError
          const appErr = err as unknown as AppError
          if (appErr.kind === 'VALIDATION' && appErr.fieldErrors) {
            // Map each backend field error onto the matching form field
            Object.entries(appErr.fieldErrors).forEach(([field, message]) => {
              form.setError(field as keyof FormValues, { message })
            })
          } else {
            // Show 422 or other errors as a root-level form error
            form.setError('root', { message: appErr.message })
          }
        },
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit user</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Username</FormLabel>
                  <FormControl>
                    <Input className="w-full" placeholder="username" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input className="w-full" type="email" placeholder="user@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Root-level error for 422 responses that are not field-specific */}
            {form.formState.errors.root && (
              <p className="text-sm text-destructive">{form.formState.errors.root.message}</p>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleClose} disabled={mutation.isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? 'Saving...' : 'Save'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
