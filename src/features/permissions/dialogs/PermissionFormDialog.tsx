/**
 * PermissionFormDialog: dialog for creating a new permission.
 *
 * WHY no edit mode?
 * The API contract defines no PUT for permissions. A permission's identity is
 * its resource + action pair; changing either would create a new permission.
 * The admin must delete the old permission and create a new one instead.
 *
 * Both resource and action are free-text inputs. The convention of UPPERCASE
 * names (PRODUCT, READ) is encouraged in the placeholder but not enforced by
 * the UI; the backend accepts any non-blank string.
 */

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
import { useCreatePermission } from '../api/usePermissionMutations'
import type { AppError } from '@/types/api'

/** Zod schema: both resource and action are required and must not be blank. */
const schema = z.object({
  resource: z.string().trim().min(1, 'Resource is required'),
  action: z.string().trim().min(1, 'Action is required'),
})

type FormValues = z.infer<typeof schema>

/** Props for PermissionFormDialog. */
interface PermissionFormDialogProps {
  /** Whether the dialog is open. */
  open: boolean
  /** Called when the dialog should close. */
  onClose: () => void
}

/**
 * Controlled dialog for creating a new RESOURCE:ACTION permission.
 * Handles 400/422 errors from the backend inline in the form.
 *
 * @param props - PermissionFormDialogProps
 * @returns Dialog component
 */
export function PermissionFormDialog({ open, onClose }: PermissionFormDialogProps): JSX.Element {
  const mutation = useCreatePermission()

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { resource: '', action: '' },
  })

  function handleClose(): void {
    form.reset()
    mutation.reset()
    onClose()
  }

  function onSubmit(values: FormValues): void {
    mutation.mutate(values, {
      onSuccess: () => handleClose(),
      onError: (err) => {
        // Cast through unknown: Axios interceptor always throws AppError
        const appErr = err as unknown as AppError
        if (appErr.kind === 'VALIDATION' && appErr.fieldErrors) {
          Object.entries(appErr.fieldErrors).forEach(([field, message]) => {
            form.setError(field as keyof FormValues, { message })
          })
        } else {
          form.setError('root', { message: appErr.message })
        }
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create permission</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="resource"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Resource</FormLabel>
                  <FormControl>
                    <Input className="w-full" placeholder="e.g. PRODUCT" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="action"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Action</FormLabel>
                  <FormControl>
                    <Input className="w-full" placeholder="e.g. READ" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Root error for 422 responses that are not field-specific */}
            {form.formState.errors.root && (
              <p className="text-sm text-destructive">{form.formState.errors.root.message}</p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? 'Creating...' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
