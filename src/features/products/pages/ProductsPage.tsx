/**
 * Paginated public product collection page.
 * WHY: Public browsing and administrator mutations share one view while preserving filter and action boundaries.
 *
 * Filter changes reset pagination so users never remain on a page that no longer exists.
 * Empty search and price values stay local UI state and are omitted by the product service.
 */

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { HasRole } from '@/components/auth/HasRole'
import { PageHeader } from '@/components/ui/PageHeader'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { useAllCategories } from '@/features/categories/api/useCategories'
import { usePagination } from '@/hooks/usePagination'
import { useClampPage } from '@/hooks/useClampPage'
import { formatMoney } from '@/lib/utils'
import { toast } from '@/lib/toast'
import type { AppError } from '@/types/api'
import { useProducts } from '../api/useProducts'
import { useDeleteProduct } from '../api/useProductMutations'
import { ProductFormDialog } from '../dialogs/ProductFormDialog'
import type { ProductResponse } from '../types'

/**
 * Convert an empty filter input into an undefined Axios value.
 * WHY: Numeric filter fields should distinguish no input from an explicit value.
 * @param value - Raw string entered in a number input
 * @returns Parsed number or undefined
 */
function parseOptionalNumber(value: string): number | undefined {
  if (!value.trim()) return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

/**
 * Render public products with filters and administrator create and row actions.
 * @returns Products page component
 */
export function ProductsPage(): JSX.Element {
  const { page, setPage, resetPage, params } = usePagination({ defaultSize: 10 })
  const categoriesQuery = useAllCategories()
  const [searchInput, setSearchInput] = useState('')
  const [productName, setProductName] = useState<string | undefined>(undefined)
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined)
  const [minPrice, setMinPrice] = useState<number | undefined>(undefined)
  const [maxPrice, setMaxPrice] = useState<number | undefined>(undefined)
  const [formProduct, setFormProduct] = useState<ProductResponse | null | undefined>(undefined)
  const [deleteTarget, setDeleteTarget] = useState<ProductResponse | null>(null)
  const deleteMutation = useDeleteProduct()
  const isFormOpen = formProduct !== undefined

  const productQuery = useProducts({
    ...params,
    categoryId,
    productName,
    minPrice,
    maxPrice,
  })

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setProductName(searchInput.trim() || undefined)
      resetPage()
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput, resetPage])

  /**
   * Confirm and submit the product deletion mutation.
   * @returns Nothing
   */
  function handleDelete(): void {
    if (!deleteTarget) return
    const target = deleteTarget
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        setDeleteTarget(null)
        toast.success('Product deleted.')
      },
      onError: (error) => {
        const appError = error as unknown as AppError
        setDeleteTarget(null)
        toast.error(appError.message)
      },
    })
  }

  const products = productQuery.data?.content ?? []
  const totalPages = productQuery.data?.totalPages ?? 0
  useClampPage(page, productQuery.data?.totalPages, setPage)

  return (
    <div className="p-6">
      <PageHeader
        title="Products"
        description="Browse products and filter the public catalog."
        actions={
          <HasRole role="ADMIN">
            <Button size="sm" onClick={() => setFormProduct(null)}>
              Create product
            </Button>
          </HasRole>
        }
      />

      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <Input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search product name"
          aria-label="Search product name"
          className="w-full"
        />

        <Select
          value={categoryId ? String(categoryId) : 'all'}
          onValueChange={(value) => {
            setCategoryId(value === 'all' ? undefined : Number(value))
            resetPage()
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categoriesQuery.data?.map((category) => (
              <SelectItem key={category.id} value={String(category.id)}>
                {category.category_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          type="number"
          min="0"
          step="0.01"
          value={minPrice ?? ''}
          onChange={(event) => {
            setMinPrice(parseOptionalNumber(event.target.value))
            resetPage()
          }}
          placeholder="Minimum price"
          aria-label="Minimum price"
          className="w-full"
        />

        <Input
          type="number"
          min="0"
          step="0.01"
          value={maxPrice ?? ''}
          onChange={(event) => {
            setMaxPrice(parseOptionalNumber(event.target.value))
            resetPage()
          }}
          placeholder="Maximum price"
          aria-label="Maximum price"
          className="w-full"
        />
      </div>

      {productQuery.isLoading && <LoadingSpinner label="Loading products" />}
      {productQuery.isError && (
        <ErrorBanner
          error={productQuery.error}
          onRetry={() => void productQuery.refetch()}
        />
      )}

      {!productQuery.isLoading && !productQuery.isError && products.length === 0 && (
        <EmptyState
          title="No products found"
          description="Adjust the filters or create the first product."
          action={
            <HasRole role="ADMIN">
              <Button size="sm" onClick={() => setFormProduct(null)}>
                Create product
              </Button>
            </HasRole>
          }
        />
      )}

      {!productQuery.isLoading && !productQuery.isError && products.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Product</th>
                  <th className="px-4 py-3 text-left font-medium">Category</th>
                  <th className="px-4 py-3 text-left font-medium">Unit price</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <HasRole role="ADMIN">
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </HasRole>
                </tr>
              </thead>
              <tbody className="divide-y">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link
                        to={`/products/${product.id}`}
                        className="font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {product.product_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {product.category_name}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {formatMoney(product.unit_price)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          product.active
                            ? 'rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700'
                            : 'rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground'
                        }
                      >
                        {product.active ? 'Active' : 'Inactive'}
                      </span>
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
                            <DropdownMenuItem
                              onClick={() => setFormProduct(product)}
                            >
                              <Pencil className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => setDeleteTarget(product)}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </HasRole>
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

      <ProductFormDialog
        open={isFormOpen}
        onClose={() => setFormProduct(undefined)}
        product={formProduct ?? null}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete product"
        description={`Delete "${deleteTarget?.product_name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
      />
    </div>
  )
}
