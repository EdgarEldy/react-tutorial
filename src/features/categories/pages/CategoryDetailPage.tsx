/**
 * Public category detail page.
 * WHY: Category details and nested products come from the public detail endpoint,
 * giving every visitor a read-only view without requiring category authentication.
 */

import { ArrowLeft, Package } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { PageHeader } from '@/components/ui/PageHeader'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/button'
import { formatMoney } from '@/lib/utils'
import type { AppError } from '@/types/api'
import { useCategory } from '../api/useCategories'

/**
 * Render category metadata and the products contained in the category.
 * @returns Category detail page component
 */
export function CategoryDetailPage(): JSX.Element {
  const { id: idParam } = useParams<{ id: string }>()
  const parsedId =
    idParam !== undefined && /^\d+$/.test(idParam) ? Number(idParam) : undefined
  const { data, isLoading, isError, error, refetch } = useCategory(parsedId)

  if (parsedId === undefined) {
    return (
      <div className="p-6">
        <PageHeader
          title="Category not found"
          description="The category link is invalid."
        />
        <EmptyState
          title="Category not found"
          description="No category exists for this link."
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/categories">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to categories
              </Link>
            </Button>
          }
        />
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="p-6">
        <PageHeader title="Category" description="Loading category details." />
        <LoadingSpinner label="Loading category" />
      </div>
    )
  }

  if (isError) {
    const appError = error as unknown as AppError
    if (appError.kind === 'NOT_FOUND' || appError.status === 404) {
      return (
        <div className="p-6">
          <PageHeader
            title="Category not found"
            description="This category may have been removed."
          />
          <EmptyState
            title="Category not found"
            description="No category exists with this identifier."
            action={
              <Button asChild size="sm" variant="outline">
                <Link to="/categories">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to categories
                </Link>
              </Button>
            }
          />
        </div>
      )
    }

    return (
      <div className="p-6">
        <PageHeader title="Category" description="Category details could not be loaded." />
        <ErrorBanner error={error} onRetry={() => void refetch()} />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="p-6">
        <PageHeader title="Category not found" />
        <EmptyState
          title="Category not found"
          description="No category exists with this identifier."
        />
      </div>
    )
  }

  return (
    <div className="p-6">
      <PageHeader
        title={data.category_name}
        description="Category details and associated products."
        actions={
          <Button asChild size="sm" variant="outline">
            <Link to="/categories">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Category ID</p>
          <p className="mt-1 font-semibold">{data.id}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Created</p>
          <p className="mt-1 font-semibold">
            {new Date(data.created_at).toLocaleDateString()}
          </p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Products</p>
          <p className="mt-1 font-semibold">{data.products.length}</p>
        </div>
      </div>

      <section className="mt-6">
        <div className="mb-3 flex items-center gap-2">
          <Package className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Products</h2>
        </div>

        {data.products.length === 0 ? (
          <EmptyState
            title="No products in this category"
            description="Products assigned to this category will appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Product</th>
                  <th className="px-4 py-3 text-left font-medium">Price</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-left font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.products.map((product) => (
                  <tr key={product.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link
                        to={`/products/${product.id}`}
                        className="font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {product.product_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{formatMoney(product.unit_price)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          product.active
                            ? 'text-green-600 dark:text-green-400'
                            : 'text-muted-foreground'
                        }
                      >
                        {product.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="max-w-md px-4 py-3 text-muted-foreground">
                      {product.description || 'No description'}
                    </td>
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
