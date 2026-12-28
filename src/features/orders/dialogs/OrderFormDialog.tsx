/**
 * Controlled order create and edit dialog.
 * WHY: Create uses cart checkout while edit sends a direct server mutation, preventing the two flows from sharing incorrect state.
 */

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Trash2 } from 'lucide-react'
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
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { formatMoney } from '@/lib/utils'
import type { AppError } from '@/types/api'
import { useCustomers } from '@/features/customers/api/useCustomers'
import { useProducts } from '@/features/products/api/useProducts'
import { useCart } from '../api/useCart'
import {
  useAddCartItem,
  useCheckout,
  useRemoveCartItem,
  useUpdateOrder,
} from '../api/useOrderMutations'
import type { OrderRequest, OrderResponse } from '../types'

const editOrderSchema = z.object({
  customer_id: z.number().int().positive('Customer is required'),
  product_id: z.number().int().positive('Product is required'),
  quantity: z
    .number({ error: 'Quantity is required' })
    .int('Quantity must be a positive whole number')
    .positive('Quantity must be a positive whole number'),
})

type EditOrderValues = z.infer<typeof editOrderSchema>

const createOrderSchema = z.object({
  product_id: z.number().int().positive('Product is required'),
  quantity: z
    .number({ error: 'Quantity is required' })
    .int('Quantity must be a positive whole number')
    .positive('Quantity must be a positive whole number'),
})

type CreateOrderValues = z.infer<typeof createOrderSchema>

/**
 * Controlled props for order create and edit dialogs.
 * WHY: The page owns open state and the selected order while this dialog owns write state.
 */
export interface OrderFormDialogProps {
  /** Whether the dialog is open. */
  open: boolean
  /** Called when the dialog should close. */
  onClose: () => void
  /** Order to edit, or null when creating from the cart. */
  order: OrderResponse | null
}

/**
 * Render cart checkout for creation or direct PUT editing for existing orders.
 * @param props - Controlled dialog props
 * @returns Order form dialog
 */
export function OrderFormDialog({
  open,
  onClose,
  order,
}: OrderFormDialogProps): JSX.Element {
  const isEditMode = order !== null
  const cartQuery = useCart(open && !isEditMode)
  const customersQuery = useCustomers({ page: 0, size: 1000 })
  const productsQuery = useProducts({ page: 0, size: 1000 })
  const addCartMutation = useAddCartItem()
  const removeCartMutation = useRemoveCartItem()
  const checkoutMutation = useCheckout()
  const updateMutation = useUpdateOrder()
  const [createError, setCreateError] = useState('')
  const [savedOrder, setSavedOrder] = useState<OrderResponse | null>(null)

  const editForm = useForm<EditOrderValues>({
    resolver: zodResolver(editOrderSchema),
    defaultValues: {
      customer_id: 0,
      product_id: 0,
      quantity: 1,
    },
  })

  const createForm = useForm<CreateOrderValues>({
    resolver: zodResolver(createOrderSchema),
    defaultValues: {
      product_id: 0,
      quantity: 1,
    },
  })

  useEffect(() => {
    if (isEditMode) {
      editForm.reset({
        customer_id: order.customer.id,
        product_id: order.product.id,
        quantity: order.quantity,
      })
    } else {
      editForm.reset()
      createForm.reset()
    }
  }, [order, isEditMode, editForm, createForm])

  /**
   * Close the dialog and reset local state.
   * @returns Nothing
   */
  function handleClose(): void {
    addCartMutation.reset()
    removeCartMutation.reset()
    checkoutMutation.reset()
    updateMutation.reset()
    createForm.reset()
    // back to the order values, so cancelled edits do not come back
    editForm.reset()
    setCreateError('')
    setSavedOrder(null)
    onClose()
  }

  /**
   * Store a mutation error for inline dialog feedback.
   * @param error - Application error returned by a mutation
   * @returns Nothing
   */
  function handleError(error: unknown): void {
    const appError = error as unknown as AppError
    if (appError.kind === 'VALIDATION' && appError.fieldErrors) {
      Object.entries(appError.fieldErrors).forEach(([field, message]) => {
        createForm.setError(field as keyof CreateOrderValues, { message })
      })
    }
    setCreateError(appError.message)
  }

  /**
   * Validate and add a product to the authenticated cart.
   * @returns Nothing
   */
  function handleAddCartItem(values: CreateOrderValues): void {
    setCreateError('')
    if (!Number.isInteger(values.quantity) || values.quantity <= 0) {
      createForm.setError('quantity', {
        message: 'Quantity must be a positive whole number',
      })
      return
    }
    addCartMutation.mutate(
      { product_id: values.product_id, quantity: values.quantity },
      { onError: handleError },
    )
  }

  /**
   * Checkout the current cart and retain the server-created order total.
   * @returns Nothing
   */
  function handleCheckout(): void {
    setCreateError('')
    checkoutMutation.mutate(undefined, {
      onSuccess: (createdOrder) => setSavedOrder(createdOrder),
      onError: handleError,
    })
  }

  /**
   * Submit direct order edits without touching cart state.
   * @param values - Validated customer, product, and quantity values
   * @returns Nothing
   */
  function handleEditSubmit(values: EditOrderValues): void {
    if (!order) return
    const body: OrderRequest = {
      customer_id: values.customer_id,
      product_id: values.product_id,
      quantity: values.quantity,
    }
    updateMutation.mutate(
      { id: order.id, body },
      { onSuccess: handleClose, onError: (error) => {
        const appError = error as unknown as AppError
        if (appError.kind === 'VALIDATION' && appError.fieldErrors) {
          Object.entries(appError.fieldErrors).forEach(([field, message]) => {
            editForm.setError(field as keyof EditOrderValues, { message })
          })
          return
        }
        editForm.setError('root', { message: appError.message })
      } },
    )
  }

  const customers = customersQuery.data?.content ?? []
  const products = productsQuery.data?.content ?? []
  const cart = cartQuery.data
  // an update carries a single product, which would drop the other lines of a larger order
  const hasSeveralItems = (order?.items.length ?? 0) > 1
  const isPending =
    addCartMutation.isPending ||
    removeCartMutation.isPending ||
    checkoutMutation.isPending ||
    updateMutation.isPending

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditMode ? 'Edit order' : 'Create order'}</DialogTitle>
        </DialogHeader>

        {isEditMode ? (
          <Form {...editForm}>
            <form
              onSubmit={editForm.handleSubmit(handleEditSubmit)}
              className="space-y-4"
              noValidate
            >
              <FormField
                control={editForm.control}
                name="customer_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer</FormLabel>
                    <Select
                      value={field.value > 0 ? String(field.value) : ''}
                      onValueChange={(value) => field.onChange(Number(value))}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Choose a customer" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {customers.map((customer) => (
                          <SelectItem key={customer.id} value={String(customer.id)}>
                            {customer.first_name} {customer.last_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editForm.control}
                name="product_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Product</FormLabel>
                    <Select
                      value={field.value > 0 ? String(field.value) : ''}
                      onValueChange={(value) => field.onChange(Number(value))}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Choose a product" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {products.map((product) => (
                          <SelectItem key={product.id} value={String(product.id)}>
                            {product.product_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editForm.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quantity</FormLabel>
                    <FormControl>
                      <Input
                        className="w-full"
                        type="number"
                        min="1"
                        step="1"
                        value={Number.isNaN(field.value) ? '' : field.value}
                        onChange={(event) => field.onChange(event.target.value === '' ? Number.NaN : Number(event.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {editForm.formState.errors.root && (
                <p className="text-sm text-destructive" role="alert">
                  {editForm.formState.errors.root.message}
                </p>
              )}

              {hasSeveralItems && (
                <p className="text-sm text-destructive" role="alert">
                  Orders with several items cannot be edited here.
                </p>
              )}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={handleClose} disabled={isPending}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending || hasSeveralItems}>
                  {isPending ? 'Saving...' : 'Save changes'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        ) : (
          <div className="space-y-4">
            {savedOrder ? (
              <div className="rounded-lg border border-green-200 bg-green-50 p-4 dark:border-green-900 dark:bg-green-950">
                <p className="text-sm text-muted-foreground">Server total</p>
                <p className="mt-1 text-2xl font-bold">{formatMoney(savedOrder.total_amount)}</p>
                <p className="mt-1 text-sm">Order {savedOrder.order_number} created.</p>
              </div>
            ) : (
              <>
                <Form {...createForm}>
                  <form
                    onSubmit={createForm.handleSubmit(handleAddCartItem)}
                    className="space-y-3"
                    noValidate
                  >
                    <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
                      <FormField
                        control={createForm.control}
                        name="product_id"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Product</FormLabel>
                            <Select
                              value={field.value > 0 ? String(field.value) : ''}
                              onValueChange={(value) => field.onChange(Number(value))}
                            >
                              <FormControl>
                                <SelectTrigger className="w-full">
                                  <SelectValue placeholder="Choose a product" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {products.map((product) => (
                                  <SelectItem key={product.id} value={String(product.id)}>
                                    {product.product_name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={createForm.control}
                        name="quantity"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Quantity</FormLabel>
                            <FormControl>
                              <Input
                                className="w-full"
                                type="number"
                                min="1"
                                step="1"
                                value={Number.isNaN(field.value) ? '' : field.value}
                                onChange={(event) => field.onChange(event.target.value === '' ? Number.NaN : Number(event.target.value))}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <Button type="submit" variant="outline" disabled={isPending}>
                      Add to cart
                    </Button>
                  </form>
                </Form>

                {cartQuery.isLoading && <p className="text-sm text-muted-foreground">Loading cart...</p>}
                {cartQuery.isError && (
                  <p className="text-sm text-destructive" role="alert">
                    Unable to load the cart.
                  </p>
                )}
                {cart && (
                  <div className="rounded-lg border p-4">
                    {cart.items.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Your cart is empty.</p>
                    ) : (
                      <div className="space-y-2">
                        {cart.items.map((item) => (
                          <div key={item.id} className="flex items-center justify-between gap-3 text-sm">
                            <span>
                              {item.product_name} × {item.quantity}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{formatMoney(item.subtotal)}</span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                                aria-label={`Remove ${item.product_name}`}
                                onClick={() => removeCartMutation.mutate(item.id, { onError: handleError })}
                                disabled={isPending}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="mt-3 border-t pt-3 text-sm text-muted-foreground">
                      Estimate: <span className="font-semibold text-foreground">{formatMoney(cart.total)}</span>
                    </p>
                  </div>
                )}
              </>
            )}

            {createError && (
              <p className="text-sm text-destructive" role="alert">{createError}</p>
            )}

            <DialogFooter>
              {savedOrder ? (
                <Button type="button" onClick={handleClose}>Done</Button>
              ) : (
                <>
                  <Button type="button" variant="outline" onClick={handleClose} disabled={isPending}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={handleCheckout}
                    disabled={isPending || !cart || cart.items.length === 0}
                  >
                    {checkoutMutation.isPending ? 'Checking out...' : 'Checkout'}
                  </Button>
                </>
              )}
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
