/**
 * Controlled customer create and edit dialog.
 * WHY: One form keeps the five customer fields and duplicate-email behavior identical for both write modes.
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
import { useCreateCustomer, useUpdateCustomer } from '../api/useCustomerMutations'
import type { CustomerResponse } from '../types'

/** Zod schema for the customer fields accepted by the API. */
const customerSchema = z.object({
  first_name: z.string().trim().min(1, 'First name is required'),
  last_name: z.string().trim().min(1, 'Last name is required'),
  telephone: z
    .string()
    .trim()
    .regex(/^\+?[0-9()\-\s]{7,20}$/, 'Enter a valid telephone number'),
  email: z.string().trim().check(z.email('Enter a valid email address')),
  address: z.string().trim().min(1, 'Address is required'),
})

type CustomerFormValues = z.infer<typeof customerSchema>

/**
 * Controlled props for customer create and edit dialogs.
 * WHY: The parent owns open state and the selected row while this dialog owns field state.
 */
export interface CustomerFormDialogProps {
  /** Whether the dialog is open. */
  open: boolean
  /** Called when the dialog should close. */
  onClose: () => void
  /** Customer to edit, or null when creating. */
  customer: CustomerResponse | null
}

/**
 * Renders the five-field customer form and keeps duplicate-email errors visible.
 * @param props - Controlled dialog props
 * @returns Customer form dialog
 */
export function CustomerFormDialog({
  open,
  onClose,
  customer,
}: CustomerFormDialogProps): JSX.Element {
  const createMutation = useCreateCustomer()
  const updateMutation = useUpdateCustomer()
  const isEditMode = customer !== null
  const isPending = createMutation.isPending || updateMutation.isPending

  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      first_name: '',
      last_name: '',
      telephone: '',
      email: '',
      address: '',
    },
  })

  useEffect(() => {
    form.reset({
      first_name: customer?.first_name ?? '',
      last_name: customer?.last_name ?? '',
      telephone: customer?.telephone ?? '',
      email: customer?.email ?? '',
      address: customer?.address ?? '',
    })
  }, [customer, form])

  /**
   * Close the controlled dialog and reset mutations and form state.
   * @returns Nothing
   */
  function handleClose(): void {
    form.reset()
    createMutation.reset()
    updateMutation.reset()
    onClose()
  }

  /**
   * Map HTTP validation and business errors onto visible form feedback.
   * @param error - Application error thrown by the mutation
   * @returns Nothing
   */
  function handleError(error: unknown): void {
    const appError = error as unknown as AppError
    if (appError.kind === 'VALIDATION' && appError.fieldErrors) {
      Object.entries(appError.fieldErrors).forEach(([field, message]) => {
        if (field in customerSchema.shape) {
          form.setError(field as keyof CustomerFormValues, { message })
        }
      })
    }
    form.setError('root', { message: appError.message })
  }

  /**
   * Submit a create or update mutation and keep the dialog open on errors.
   * @param values - Validated customer form values
   * @returns Nothing
   */
  function onSubmit(values: CustomerFormValues): void {
    if (isEditMode) {
      updateMutation.mutate(
        { id: customer.id, body: values },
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
          <DialogTitle>{isEditMode ? 'Edit customer' : 'Create customer'}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="first_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>First name</FormLabel>
                  <FormControl>
                    <Input className="w-full" placeholder="Ada" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
                )}
              />

            <FormField
              control={form.control}
              name="last_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Last name</FormLabel>
                  <FormControl>
                    <Input className="w-full" placeholder="Lovelace" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
            )}
            />

            <FormField
              control={form.control}
              name="telephone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Telephone</FormLabel>
                  <FormControl>
                    <Input className="w-full" placeholder="+1 (555) 123-4567" {...field} />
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
                    <Input className="w-full" type="email" placeholder="ada@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address</FormLabel>
                  <FormControl>
                    <Input className="w-full" placeholder="London" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {form.formState.errors.root && (
              <p className="text-sm text-destructive" role="alert">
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
