/**
 * Controlled product create and edit dialog.
 * WHY: One form keeps validation and category selection consistent across both mutation modes.
 */

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { AppError } from '@/types/api'
import { useAllCategories } from '@/features/categories/api/useCategories'
import { useProduct } from '../api/useProducts'
import { useCreateProduct, useUpdateProduct } from '../api/useProductMutations'
import type { ProductRequest, ProductResponse } from '../types'

/**
 * Zod schema enforcing product fields required by the API contract.
 * WHY: Client validation fails before network calls and gives precise field errors.
 */
const schema = z.object({
  product_name: z
    .string()
    .trim()
    .min(1, 'Product name is required'),
  unit_price: z
    .number({ error: 'Unit price is required' })
    .positive('Unit price must be greater than 0'),
  description: z.string().trim().optional(),
  category_id: z
    .number()
    .positive('Category is required'),
})

type FormValues = z.infer<typeof schema>

/**
 * Props for the controlled ProductFormDialog.
 * WHY: The parent owns open state so create and edit row actions share one dialog instance.
 */
interface ProductFormDialogProps {
  open: boolean
  onClose: () => void
  product: ProductResponse | null
}

/**
 * Render product create and edit form with category loading and conflict recovery.
 * @param props - Controlled dialog props
 * @returns Product form dialog
 */
export function ProductFormDialog({
  open,
  onClose,
  product,
}: ProductFormDialogProps): JSX.Element {
  const createMutation = useCreateProduct()
  const updateMutation = useUpdateProduct()
  const categoryQuery = useAllCategories()
  const [conflict, setConflict] = useState(false)
  const reloadQuery = useProduct(conflict ? product?.id : undefined)
  const isEditMode = product !== null
  const isPending = createMutation.isPending || updateMutation.isPending

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      product_name: '',
      unit_price: 0,
      description: '',
      category_id: 0,
    },
  })

  useEffect(() => {
    form.reset({
      product_name: product?.product_name ?? '',
      unit_price: product?.unit_price ?? 0,
      description: product?.description ?? '',
      category_id: product?.category_id ?? 0,
    })
  }, [product, form])

  /**
   * Reset mutation and form state before closing the controlled dialog.
   * @returns Nothing
   */
  function handleClose(): void {
    form.reset()
    createMutation.reset()
    updateMutation.reset()
    setConflict(false)
    onClose()
  }

  /**
   * Reload the latest product after an optimistic update conflict.
   * @returns Nothing
   */
  async function handleReload(): Promise<void> {
    const result = await reloadQuery.refetch()
    if (result.data === undefined) return
    form.reset({
      product_name: result.data.product_name,
      unit_price: result.data.unit_price,
      description: result.data.description,
      category_id: result.data.category_id,
    })
    setConflict(false)
  }

  /**
   * Map backend validation and conflict errors to form state.
   * @param error - Mapped application error thrown by the mutation
   * @returns Nothing
   */
  function handleError(error: unknown): void {
    const appError = error as unknown as AppError
    if (appError.kind === 'VALIDATION' && appError.fieldErrors) {
      Object.entries(appError.fieldErrors).forEach(([field, message]) => {
        form.setError(field as keyof FormValues, { message })
      })
      return
    }

    if (appError.kind === 'CONFLICT') {
      setConflict(true)
      form.setError('root', {
        message: 'This product changed elsewhere. Reload its latest values before saving again.',
      })
      return
    }

    form.setError('root', { message: appError.message })
  }

  /**
   * Submit a create or update product mutation.
   * @param values - Validated product form values
   * @returns Nothing
   */
  function onSubmit(values: FormValues): void {
    const body: ProductRequest = {
      category_id: values.category_id,
      product_name: values.product_name,
      unit_price: values.unit_price,
      // an update sends the empty string so a cleared description is really removed
      ...(values.description || isEditMode ? { description: values.description ?? '' } : {}),
    }

    if (isEditMode && product) {
      updateMutation.mutate(
        { id: product.id, body },
        { onSuccess: handleClose, onError: handleError },
      )
      return
    }

    createMutation.mutate(body, {
      onSuccess: handleClose,
      onError: handleError,
    })
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      if (!isOpen) handleClose()
    }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditMode ? 'Edit product' : 'Create product'}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="product_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Product name</FormLabel>
                  <FormControl>
                    <Input className="w-full" placeholder="e.g. Wireless Mouse" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="unit_price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Unit price</FormLabel>
                  <FormControl>
                    <Input
                      className="w-full"
                      type="number"
                      min="0"
                      step="0.01"
                      value={Number.isNaN(field.value) ? '' : field.value}
                      onChange={(event) => {
                        const value = event.target.value
                        field.onChange(value === '' ? Number.NaN : Number(value))
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="category_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Category</FormLabel>
                  <Select
                    value={field.value && field.value > 0 ? String(field.value) : ''}
                    onValueChange={(value) => field.onChange(Number(value))}
                    disabled={categoryQuery.isLoading}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categoryQuery.data?.map((category) => (
                        <SelectItem key={category.id} value={String(category.id)}>
                          {category.category_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Input className="w-full" placeholder="Optional description" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {form.formState.errors.root && (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3">
                <p className="text-sm text-destructive">
                  {form.formState.errors.root.message}
                </p>
                {conflict && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={() => void handleReload()}
                    disabled={reloadQuery.isFetching}
                  >
                    {reloadQuery.isFetching ? 'Reloading...' : 'Reload'}
                  </Button>
                )}
              </div>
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
