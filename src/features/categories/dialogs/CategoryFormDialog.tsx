/**
 * Controlled category create and edit dialog.
 * WHY: A shared form keeps create and edit payload validation consistent while reusing one mutation flow.
 */

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import type { AppError } from '@/types/api'
import { useCreateCategory, useUpdateCategory } from '../api/useCategoryMutations'
import type { CategoryResponse } from '../types'

/** Zod schema requiring a category name that is not blank. */
const schema = z.object({
  category_name: z
    .string()
    .trim()
    .min(1, 'Category name is required'),
})

type FormValues = z.infer<typeof schema>

/** Props for CategoryFormDialog. */
interface CategoryFormDialogProps {
  /** Whether the dialog is open. */
  open: boolean
  /** Called when the dialog should close. */
  onClose: () => void
  /** Category to edit, or null when creating. */
  category: CategoryResponse | null
}

/**
 * Renders the category form and maps backend validation into React Hook Form.
 * @param props - Controlled dialog props
 * @returns Category form dialog
 */
export function CategoryFormDialog({
  open,
  onClose,
  category,
}: CategoryFormDialogProps): JSX.Element {
  const createMutation = useCreateCategory()
  const updateMutation = useUpdateCategory()
  const isEditMode = category !== null
  const isPending = createMutation.isPending || updateMutation.isPending

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { category_name: '' },
  })

  useEffect(() => {
    form.reset({ category_name: category?.category_name ?? '' })
  }, [category, form])

/**
 * Reset the form and close the controlled dialog.
 * @returns Nothing
 */
  function handleClose(): void {
    form.reset()
    createMutation.reset()
    updateMutation.reset()
    onClose()
  }

/**
 * Map a backend validation or business error onto the category form.
 * @param error - Mapped application error thrown by the mutation
 * @returns Nothing
 */
  function handleError(error: unknown): void {
    const appError = error as unknown as AppError
    if (appError.kind === 'VALIDATION' && appError.fieldErrors) {
      Object.entries(appError.fieldErrors).forEach(([field, message]) => {
        form.setError(field as keyof FormValues, { message })
      })
    } else {
      form.setError('root', { message: appError.message })
    }
  }

/**
 * Submit a category create or update mutation.
 * @param values - Validated category form values
 * @returns Nothing
 */
  function onSubmit(values: FormValues): void {
    if (isEditMode) {
      updateMutation.mutate(
        { id: category.id, body: values },
        { onSuccess: handleClose, onError: handleError },
      )
      return
    }

    createMutation.mutate(values, {
      onSuccess: handleClose,
      onError: handleError,
    })
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditMode ? 'Edit category' : 'Create category'}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="category_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category name</FormLabel>
                  <FormControl>
                    <Input className="w-full" placeholder="e.g. Electronics" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {form.formState.errors.root && (
              <p className="text-sm text-destructive">
                {form.formState.errors.root.message}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isPending}
              >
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
