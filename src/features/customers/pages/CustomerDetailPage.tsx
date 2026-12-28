/**
 * Customer detail and order-history page.
 * WHY: Customer metadata and embedded ordered lines come from the detail endpoint while order history uses its paginated endpoint.
 */

import { ArrowLeft, ReceiptText, ShoppingBag } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { PageHeader } from '@/components/ui/PageHeader'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/button'
import { usePagination } from '@/hooks/usePagination'
import { useClampPage } from '@/hooks/useClampPage'
import { formatMoney } from '@/lib/utils'
import type { AppError } from '@/types/api'
import { useCustomer, useCustomerOrders } from '../api/useCustomers'

/**
 * Render customer information, ordered product lines, lifetime total, and paginated order history.
 * @returns Customer detail page component
 */
export function CustomerDetailPage(): JSX.Element {
  const { id: idParam } = useParams<{ id: string }>()
  const parsedId =
    idParam !== undefined && /^\d+$/.test(idParam) ? Number(idParam) : undefined
  const customerQuery = useCustomer(parsedId)
  const { page, setPage, params } = usePagination({ defaultSize: 10 })
  const ordersQuery = useCustomerOrders(parsedId, params)
  useClampPage(page, ordersQuery.data?.totalPages, setPage)

  if (parsedId === undefined) {
    return (
      <div className="p-6">
        <PageHeader title="Customer not found" description="The customer link is invalid." />
        <EmptyState
          title="Customer not found"
          description="No customer exists for this link."
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/customers">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to customers
              </Link>
            </Button>
          }
        />
      </div>
    )
  }

  if (customerQuery.isLoading) {
    return (
      <div className="p-6">
        <PageHeader title="Customer" description="Loading customer details." />
        <LoadingSpinner label="Loading customer" />
      </div>
    )
  }

  if (customerQuery.isError) {
    const appError = customerQuery.error as unknown as AppError
    if (appError.kind === 'NOT_FOUND' || appError.status === 404) {
      return (
        <div className="p-6">
          <PageHeader
            title="Customer not found"
            description="This customer may have been removed."
          />
          <EmptyState
            title="Customer not found"
            description="No customer exists with this identifier."
            action={
              <Button asChild size="sm" variant="outline">
                <Link to="/customers">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to customers
                </Link>
              </Button>
            }
          />
        </div>
      )
    }

    return (
      <div className="p-6">
        <PageHeader title="Customer" description="Customer details could not be loaded." />
        <ErrorBanner
          error={customerQuery.error}
          onRetry={() => void customerQuery.refetch()}
        />
      </div>
    )
  }

  if (!customerQuery.data) {
    return (
      <div className="p-6">
        <PageHeader title="Customer not found" />
        <EmptyState
          title="Customer not found"
          description="No customer exists with this identifier."
        />
      </div>
    )
  }

  const customer = customerQuery.data
  const orders = ordersQuery.data?.content ?? []
  const totalPages = ordersQuery.data?.totalPages ?? 0

  return (
    <div className="p-6">
      <PageHeader
        title={`${customer.first_name} ${customer.last_name}`}
        description="Customer information, purchases, and order history."
        actions={
          <Button asChild size="sm" variant="outline">
            <Link to="/customers">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Email</p>
          <p className="mt-1 font-semibold">{customer.email}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Telephone</p>
          <p className="mt-1 font-semibold">{customer.telephone}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Address</p>
          <p className="mt-1 font-semibold">{customer.address}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Lifetime total</p>
          <p className="mt-1 font-semibold">{formatMoney(customer.total)}</p>
        </div>
      </div>

      <section className="mt-6">
        <div className="mb-3 flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Ordered products</h2>
        </div>

        {customer.products.length === 0 ? (
          <EmptyState
            title="No ordered products"
            description="Products from this customer's orders will appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Product</th>
                  <th className="px-4 py-3 text-left font-medium">Order</th>
                  <th className="px-4 py-3 text-left font-medium">Quantity</th>
                  <th className="px-4 py-3 text-left font-medium">Unit price</th>
                  <th className="px-4 py-3 text-left font-medium">Line total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {customer.products.map((line) => (
                  <tr key={line.order_id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link
                        to={`/products/${line.product_id}`}
                        className="font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {line.product_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">#{line.order_id}</td>
                    <td className="px-4 py-3">{line.quantity}</td>
                    <td className="px-4 py-3">{formatMoney(line.unit_price)}</td>
                    <td className="px-4 py-3 font-medium">{formatMoney(line.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-center gap-2">
          <ReceiptText className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Order history</h2>
        </div>

        {ordersQuery.isLoading && <LoadingSpinner label="Loading order history" />}
        {ordersQuery.isError && (
          <ErrorBanner
            error={ordersQuery.error}
            onRetry={() => void ordersQuery.refetch()}
          />
        )}
        {!ordersQuery.isLoading && !ordersQuery.isError && orders.length === 0 && (
          <EmptyState
            title="No orders found"
            description="Completed and pending orders for this customer will appear here."
          />
        )}
        {!ordersQuery.isLoading && !ordersQuery.isError && orders.length > 0 && (
          <>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">Order</th>
                    <th className="px-4 py-3 text-left font-medium">Status</th>
                    <th className="px-4 py-3 text-left font-medium">Quantity</th>
                    <th className="px-4 py-3 text-left font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Link
                          to={`/orders/${order.id}`}
                          className="font-medium text-primary underline-offset-4 hover:underline"
                        >
                          {order.order_number}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-muted px-2 py-1 text-xs">
                          {order.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">{order.quantity}</td>
                      <td className="px-4 py-3 font-medium">
                        {formatMoney(order.total_amount)}
                      </td>
                    </tr>
                  ))}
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
      </section>
    </div>
  )
}
