/**
 * Paginated order administration page.
 * WHY: Order browsing combines flat server pagination with filters and ADMIN-only row actions.
 */

import { Fragment, useState } from 'react'
import { Link } from 'react-router'
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { HasRole } from '@/components/auth/HasRole'
import { PageHeader } from '@/components/ui/PageHeader'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { usePagination } from '@/hooks/usePagination'
import { useClampPage } from '@/hooks/useClampPage'
import { formatMoney } from '@/lib/utils'
import { toast } from '@/lib/toast'
import type { AppError } from '@/types/api'
import { useCustomers } from '@/features/customers/api/useCustomers'
import { useProducts } from '@/features/products/api/useProducts'
import { useOrders } from '../api/useOrders'
import { useDeleteOrder, useUpdateOrderStatus } from '../api/useOrderMutations'
import { OrderFormDialog } from '../dialogs/OrderFormDialog'
import type { OrderResponse, OrderStatusUpdateRequest } from '../types'

/**
 * Map an order status to a consistent visual badge variant.
 * WHY: Pending, confirmed, and cancelled states need stable semantic colours.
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
 * Render the flat order collection with filters, status badges, and guarded actions.
 * @returns Orders page component
 */
export function OrdersPage(): JSX.Element {
  const { page, setPage, resetPage, params } = usePagination({ defaultSize: 10 })
  const [customerId, setCustomerId] = useState<number | undefined>(undefined)
  const [productId, setProductId] = useState<number | undefined>(undefined)
  const [formOrder, setFormOrder] = useState<OrderResponse | null | undefined>(undefined)
  const [deleteTarget, setDeleteTarget] = useState<OrderResponse | null>(null)
  const [rowError, setRowError] = useState<{ id: number; message: string } | null>(null)
  const customersQuery = useCustomers({ page: 0, size: 1000 })
  const productsQuery = useProducts({ page: 0, size: 1000 })
  const ordersQuery = useOrders({ ...params, customerId, productId })
  const deleteMutation = useDeleteOrder()
  const statusMutation = useUpdateOrderStatus()
  const isFormOpen = formOrder !== undefined

  /**
   * Confirm and submit an order deletion.
   * @returns Nothing
   */
  function handleDelete(): void {
    if (!deleteTarget) return
    const target = deleteTarget
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        setDeleteTarget(null)
        setRowError(null)
        toast.success('Order deleted.')
      },
      onError: (error) => {
        const appError = error as unknown as AppError
        setDeleteTarget(null)
        setRowError({ id: target.id, message: appError.message })
      },
    })
  }

  /**
   * Submit an administrator order status change.
   * @param order - Order row to update
   * @param status - New supported status
   * @returns Nothing
   */
  function handleStatus(
    order: OrderResponse,
    status: OrderStatusUpdateRequest['status'],
  ): void {
    statusMutation.mutate(
      { id: order.id, body: { status } },
      {
        onSuccess: () => {
          setRowError(null)
          toast.success(`Order status changed to ${status}.`)
        },
        onError: (error) => {
          const appError = error as unknown as AppError
          setRowError({ id: order.id, message: appError.message })
        },
      },
    )
  }

  const orders = ordersQuery.data?.content ?? []
  const totalPages = ordersQuery.data?.totalPages ?? 0
  useClampPage(page, ordersQuery.data?.totalPages, setPage)
  const customers = customersQuery.data?.content ?? []
  const products = productsQuery.data?.content ?? []

  return (
    <div className="p-6">
      <PageHeader
        title="Orders"
        description="Browse order totals and manage order lifecycle."
        actions={
          <HasRole role="ADMIN">
            <Button size="sm" onClick={() => setFormOrder(null)}>
              Create order
            </Button>
          </HasRole>
        }
      />

      <div className="mb-4 grid gap-3 md:grid-cols-2">
        <Select
          value={customerId === undefined ? '' : String(customerId)}
          onValueChange={(value) => {
            setCustomerId(value === 'all' ? undefined : Number(value))
            resetPage()
          }}
        >
          <SelectTrigger className="w-full" aria-label="Filter by customer">
            <SelectValue placeholder="Filter by customer" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All customers</SelectItem>
            {customers.map((customer) => (
              <SelectItem key={customer.id} value={String(customer.id)}>
                {customer.first_name} {customer.last_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={productId === undefined ? '' : String(productId)}
          onValueChange={(value) => {
            setProductId(value === 'all' ? undefined : Number(value))
            resetPage()
          }}
        >
          <SelectTrigger className="w-full" aria-label="Filter by product">
            <SelectValue placeholder="Filter by product" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All products</SelectItem>
            {products.map((product) => (
              <SelectItem key={product.id} value={String(product.id)}>
                {product.product_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {ordersQuery.isLoading && <LoadingSpinner label="Loading orders" />}
      {ordersQuery.isError && (
        <ErrorBanner
          error={ordersQuery.error}
          onRetry={() => void ordersQuery.refetch()}
        />
      )}

      {!ordersQuery.isLoading && !ordersQuery.isError && orders.length === 0 && (
        <EmptyState
          title="No orders found"
          description="Adjust the filters or create the first order."
          action={
            <HasRole role="ADMIN">
              <Button size="sm" onClick={() => setFormOrder(null)}>
                Create order
              </Button>
            </HasRole>
          }
        />
      )}

      {!ordersQuery.isLoading && !ordersQuery.isError && orders.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Order</th>
                  <th className="px-4 py-3 text-left font-medium">Customer</th>
                  <th className="px-4 py-3 text-left font-medium">Product</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-left font-medium">Quantity</th>
                  <th className="px-4 py-3 text-left font-medium">Total</th>
                  <HasRole role="ADMIN">
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </HasRole>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((order) => {
                  const thisRowError =
                    rowError?.id === order.id ? rowError.message : null
                  return (
                    <Fragment key={order.id}>
                      <tr className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">
                          <Link
                            to={`/orders/${order.id}`}
                            className="text-primary underline-offset-4 hover:underline"
                          >
                            {order.order_number}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          {order.customer.first_name} {order.customer.last_name}
                        </td>
                        <td className="px-4 py-3">{order.product.product_name}</td>
                        <td className="px-4 py-3">
                          <Badge variant={statusVariant(order.status)}>{order.status}</Badge>
                        </td>
                        <td className="px-4 py-3">{order.quantity}</td>
                        <td className="px-4 py-3 font-medium">
                          {formatMoney(order.total_amount)}
                        </td>
                        <HasRole role="ADMIN">
                          <td className="px-4 py-3 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                  <MoreHorizontal className="h-4 w-4" />
                                  <span className="sr-only">Open menu</span>
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {(['PENDING', 'CONFIRMED', 'CANCELLED'] as const).map((status) => (
                                  <DropdownMenuItem
                                    key={status}
                                    disabled={status === order.status || statusMutation.isPending}
                                    onClick={() => handleStatus(order, status)}
                                  >
                                    Set {status.toLowerCase()}
                                  </DropdownMenuItem>
                                ))}
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => setFormOrder(order)}>
                                  <Pencil className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => setDeleteTarget(order)}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </HasRole>
                      </tr>
                      {thisRowError && (
                        <tr>
                          <td colSpan={7} className="px-4 py-2 text-sm text-destructive">
                            {thisRowError}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Page {page + 1} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <OrderFormDialog
        open={isFormOpen}
        onClose={() => setFormOrder(undefined)}
        order={formOrder ?? null}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete order"
        description={`Delete "${deleteTarget?.order_number ?? ''}"? This action cannot be undone.`}
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
      />
    </div>
  )
}
