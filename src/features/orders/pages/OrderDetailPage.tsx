/**
 * Order detail page.
 * WHY: Order detail presents embedded customer and product data plus the server-computed total and item rows.
 */

import { useState } from 'react'
import { ArrowLeft, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { HasRole } from '@/components/auth/HasRole'
import { PageHeader } from '@/components/ui/PageHeader'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { formatMoney } from '@/lib/utils'
import { toast } from '@/lib/toast'
import type { AppError } from '@/types/api'
import { useOrder } from '../api/useOrders'
import { useDeleteOrder, useUpdateOrderStatus } from '../api/useOrderMutations'
import { OrderFormDialog } from '../dialogs/OrderFormDialog'
import type { OrderResponse, OrderStatusUpdateRequest } from '../types'

/**
 * Map an order status to a badge variant.
 * WHY: Status colors remain consistent between list and detail views.
 * @param status - Supported order status
 * @returns Badge variant name
 */
function statusVariant(
  status: OrderResponse['status'],
): 'warning' | 'success' | 'destructive' {
  if (status === 'CONFIRMED') return 'success'
  if (status === 'CANCELLED') return 'destructive'
  return 'warning'
}

/**
 * Render order metadata, embedded customer and product details, and item rows.
 * @returns Order detail page component
 */
export function OrderDetailPage(): JSX.Element {
  const navigate = useNavigate()
  const { id: idParam } = useParams<{ id: string }>()
  const parsedId =
    idParam !== undefined && /^\d+$/.test(idParam) ? Number(idParam) : undefined
  const orderQuery = useOrder(parsedId)
  const statusMutation = useUpdateOrderStatus()
  const deleteMutation = useDeleteOrder()
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  /**
   * Change the order status as an administrator.
   * @param status - New supported status
   * @returns Nothing
   */
  function handleStatus(status: OrderStatusUpdateRequest['status']): void {
    if (parsedId === undefined) return
    statusMutation.mutate(
      { id: parsedId, body: { status } },
      {
        onSuccess: () => toast.success(`Order status changed to ${status}.`),
        onError: (error) => {
          const appError = error as unknown as AppError
          toast.error(appError.message)
        },
      },
    )
  }

  /**
   * Delete this order after confirmation.
   * @returns Nothing
   */
  function handleDelete(): void {
    if (parsedId === undefined) return
    deleteMutation.mutate(parsedId, {
      onSuccess: () => {
        setDeleteOpen(false)
        toast.success('Order deleted.')
        navigate('/orders')
      },
      onError: (error) => {
        const appError = error as unknown as AppError
        setDeleteOpen(false)
        toast.error(appError.message)
      },
    })
  }

  if (parsedId === undefined) {
    return (
      <div className="p-6">
        <PageHeader title="Order not found" description="The order link is invalid." />
        <EmptyState
          title="Order not found"
          description="No order exists for this link."
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/orders">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to orders
              </Link>
            </Button>
          }
        />
      </div>
    )
  }

  if (orderQuery.isLoading) {
    return (
      <div className="p-6">
        <PageHeader title="Order" description="Loading order details." />
        <LoadingSpinner label="Loading order" />
      </div>
    )
  }

  if (orderQuery.isError) {
    const appError = orderQuery.error as unknown as AppError
    if (appError.kind === 'NOT_FOUND' || appError.status === 404) {
      return (
        <div className="p-6">
          <PageHeader title="Order not found" description="This order may have been removed." />
          <EmptyState
            title="Order not found"
            description="No order exists with this identifier."
            action={
              <Button asChild size="sm" variant="outline">
                <Link to="/orders">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to orders
                </Link>
              </Button>
            }
          />
        </div>
      )
    }
    return (
      <div className="p-6">
        <PageHeader title="Order" description="Order details could not be loaded." />
        <ErrorBanner
          error={orderQuery.error}
          onRetry={() => void orderQuery.refetch()}
        />
      </div>
    )
  }

  if (!orderQuery.data) {
    return (
      <div className="p-6">
        <PageHeader title="Order not found" />
        <EmptyState title="Order not found" description="No order exists with this identifier." />
      </div>
    )
  }

  const order = orderQuery.data

  return (
    <div className="p-6">
      <PageHeader
        title={order.order_number}
        description="Order customer, product, status, and server total."
        actions={
          <div className="flex gap-2">
            <Button asChild size="sm" variant="outline">
              <Link to="/orders">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Link>
            </Button>
            <HasRole role="ADMIN">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    <MoreHorizontal className="mr-2 h-4 w-4" />
                    Actions
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {(['PENDING', 'CONFIRMED', 'CANCELLED'] as const).map((status) => (
                    <DropdownMenuItem
                      key={status}
                      disabled={status === order.status || statusMutation.isPending}
                      onClick={() => handleStatus(status)}
                    >
                      Set {status.toLowerCase()}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setEditOpen(true)}>
                    <Pencil className="mr-2 h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </HasRole>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Status</p>
          <Badge className="mt-2" variant={statusVariant(order.status)}>
            {order.status}
          </Badge>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Customer</p>
          <p className="mt-1 font-semibold">
            {order.customer.first_name} {order.customer.last_name}
          </p>
          <p className="text-sm text-muted-foreground">{order.customer.email}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Product</p>
          <p className="mt-1 font-semibold">{order.product.product_name}</p>
          <p className="text-sm text-muted-foreground">
            {formatMoney(order.product.unit_price)} each
          </p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Total amount</p>
          <p className="mt-1 text-xl font-bold">{formatMoney(order.total_amount)}</p>
        </div>
      </div>

      <section className="mt-6">
        <h2 className="mb-3 text-lg font-semibold">Order items</h2>
        {order.items.length === 0 ? (
          <EmptyState
            title="No order items"
            description="This order has no item rows."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Product</th>
                  <th className="px-4 py-3 text-left font-medium">Unit price</th>
                  <th className="px-4 py-3 text-left font-medium">Quantity</th>
                  <th className="px-4 py-3 text-left font-medium">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {order.items.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium">{item.product_name}</td>
                    <td className="px-4 py-3">{formatMoney(item.unit_price)}</td>
                    <td className="px-4 py-3">{item.quantity}</td>
                    <td className="px-4 py-3 font-medium">{formatMoney(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <OrderFormDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        order={order}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete order"
        description={`Delete "${order.order_number}"? This action cannot be undone.`}
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
      />
    </div>
  )
}
