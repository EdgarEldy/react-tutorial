/**
 * Authenticated dashboard page.
 * WHY: The root route must summarize the application instead of rendering
 * the Categories feature as an accidental placeholder.
 */

import { Link } from 'react-router'
import { ArrowRight, Package, ShoppingCart, Users } from 'lucide-react'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { formatMoney } from '@/lib/utils'
import { useAllCategories } from '@/features/categories/api/useCategories'
import { useProducts } from '@/features/products/api/useProducts'
import { useCustomers } from '@/features/customers/api/useCustomers'
import { useOrders } from '@/features/orders/api/useOrders'

/**
 * Render dashboard summary cards and recent orders from server data.
 * @returns Dashboard page component
 */
export function DashboardPage(): JSX.Element {
  const categoriesQuery = useAllCategories()
  const productsQuery = useProducts({ page: 0, size: 1000 })
  const customersQuery = useCustomers({ page: 0, size: 5 })
  const ordersQuery = useOrders({ page: 0, size: 5, sort: 'id,desc' })

  const isLoading =
    categoriesQuery.isLoading ||
    productsQuery.isLoading ||
    customersQuery.isLoading ||
    ordersQuery.isLoading
  const failedQuery =
    categoriesQuery.isError ||
    productsQuery.isError ||
    customersQuery.isError ||
    ordersQuery.isError

  if (isLoading) {
    return (
      <div className="p-6">
        <LoadingSpinner label="Loading dashboard" />
      </div>
    )
  }

  if (failedQuery) {
    return (
      <div className="p-6">
        <ErrorBanner
          error={categoriesQuery.error ?? productsQuery.error ?? customersQuery.error ?? ordersQuery.error}
          onRetry={() => {
            void categoriesQuery.refetch()
            void productsQuery.refetch()
            void customersQuery.refetch()
            void ordersQuery.refetch()
          }}
        />
      </div>
    )
  }

  const categoryCount = categoriesQuery.data?.length ?? 0
  const productCount = productsQuery.data?.totalElements ?? 0
  const customerCount = customersQuery.data?.totalElements ?? 0
  const orderPage = ordersQuery.data
  const recentOrders = orderPage?.content ?? []
  const totalRevenue = recentOrders.reduce(
    (sum, order) => sum + order.total_amount,
    0,
  )

  return (
    <div className="p-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Categories"
          value={String(categoryCount)}
          icon={<Package className="h-5 w-5" />}
          to="/categories"
        />
        <SummaryCard
          title="Products"
          value={String(productCount)}
          icon={<Package className="h-5 w-5" />}
          to="/products"
        />
        <SummaryCard
          title="Customers"
          value={String(customerCount)}
          icon={<Users className="h-5 w-5" />}
          to="/customers"
        />
        <SummaryCard
          title="Recent order value"
          value={formatMoney(totalRevenue)}
          icon={<ShoppingCart className="h-5 w-5" />}
          to="/orders"
        />
      </div>

      <section className="mt-6 overflow-hidden rounded-lg border">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="font-semibold">Recent orders</h2>
          <Link to="/orders" className="flex items-center gap-1 text-sm text-primary hover:underline">
            View all
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {recentOrders.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No recent orders found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Order</th>
                  <th className="px-4 py-3 text-left font-medium">Customer</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td className="px-4 py-3">
                      <Link className="font-medium text-primary hover:underline" to={`/orders/${order.id}`}>
                        {order.order_number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{order.customer.first_name} {order.customer.last_name}</td>
                    <td className="px-4 py-3">{order.status}</td>
                    <td className="px-4 py-3 text-right font-medium">{formatMoney(order.total_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

interface SummaryCardProps {
  title: string
  value: string
  icon: JSX.Element
  to: string
}

/**
 * Render one dashboard navigation summary card.
 * @param props - Card label, value, icon and destination
 * @returns Dashboard summary card
 */
function SummaryCard({
  title,
  value,
  icon,
  to,
}: SummaryCardProps): JSX.Element {
  return (
    <Link to={to} className="rounded-lg border p-4 transition-colors hover:bg-muted/30">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{title}</p>
        <span className="text-primary">{icon}</span>
      </div>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </Link>
  )
}
