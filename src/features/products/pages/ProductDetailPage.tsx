/**
 * Public product detail page.
 * WHY: Product detail reads remain public and present catalog content without exposing write permissions.
 *
 * Administrator editing and deletion are gated by HasRole and reuse the same dialogs as the list page.
 */

import { useState } from 'react'
import { ArrowLeft, Image as ImageIcon, Package, Pencil, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { HasRole } from '@/components/auth/HasRole'
import { PageHeader } from '@/components/ui/PageHeader'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { formatMoney } from '@/lib/utils'
import { toast } from '@/lib/toast'
import type { AppError } from '@/types/api'
import { useProduct } from '../api/useProducts'
import { useDeleteProduct } from '../api/useProductMutations'
import { ProductFormDialog } from '../dialogs/ProductFormDialog'
import type { ProductImageResponse, ProductResponse } from '../types'

/**
 * Sort product images by display order and prefer the primary image.
 * WHY: The contract may return images in any order while detail UI needs deterministic presentation.
 * @param images - Product image metadata returned by the API
 * @returns A copied image array in display order
 */
function sortImages(images: ProductImageResponse[]): ProductImageResponse[] {
  return [...images].sort((left, right) => {
    if (left.is_primary !== right.is_primary) {
      return left.is_primary ? -1 : 1
    }
    return left.display_order - right.display_order
  })
}

/**
 * Render public product metadata, primary image, image gallery, and administrator actions.
 * @returns Product detail page component
 */
export function ProductDetailPage(): JSX.Element {
  const { id: idParam } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const parsedId =
    idParam !== undefined && /^\d+$/.test(idParam) ? Number(idParam) : undefined
  const productQuery = useProduct(parsedId)
  const deleteMutation = useDeleteProduct()
  const [formOpen, setFormOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  /**
   * Delete the current product and return to the public product collection.
   * @returns Nothing
   */
  function handleDelete(): void {
    if (!productQuery.data) return
    const target: ProductResponse = productQuery.data
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        setDeleteOpen(false)
        toast.success('Product deleted.')
        navigate('/products')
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
        <PageHeader
          title="Product not found"
          description="The product link is invalid."
        />
        <EmptyState
          title="Product not found"
          description="No product exists for this link."
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/products">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to products
              </Link>
            </Button>
          }
        />
      </div>
    )
  }

  if (productQuery.isLoading) {
    return (
      <div className="p-6">
        <PageHeader title="Product" description="Loading product details." />
        <LoadingSpinner label="Loading product" />
      </div>
    )
  }

  if (productQuery.isError) {
    const appError = productQuery.error as unknown as AppError
    if (appError.kind === 'NOT_FOUND' || appError.status === 404) {
      return (
        <div className="p-6">
          <PageHeader
            title="Product not found"
            description="This product may have been removed."
          />
          <EmptyState
            title="Product not found"
            description="No product exists with this identifier."
            action={
              <Button asChild size="sm" variant="outline">
                <Link to="/products">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to products
                </Link>
              </Button>
            }
          />
        </div>
      )
    }

    return (
      <div className="p-6">
        <PageHeader title="Product" description="Product details could not be loaded." />
        <ErrorBanner
          error={productQuery.error}
          onRetry={() => void productQuery.refetch()}
        />
      </div>
    )
  }

  if (!productQuery.data) {
    return (
      <div className="p-6">
        <PageHeader title="Product not found" />
        <EmptyState
          title="Product not found"
          description="No product exists with this identifier."
        />
      </div>
    )
  }

  const product = productQuery.data
  const images = sortImages(product.images)
  const primaryImage = images.find((image) => image.is_primary) ?? images[0]

  return (
    <div className="p-6">
      <PageHeader
        title={product.product_name}
        description={product.category_name}
        actions={
          <div className="flex gap-2">
            <Button asChild size="sm" variant="outline">
              <Link to="/products">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Link>
            </Button>
            <HasRole role="ADMIN">
              <Button size="sm" variant="outline" onClick={() => setFormOpen(true)}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-destructive"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </Button>
            </HasRole>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="overflow-hidden rounded-lg border bg-muted/20 lg:col-span-1">
          {primaryImage ? (
            <img
              src={primaryImage.image_url}
              alt={primaryImage.alt_text || product.product_name}
              className="aspect-square h-full w-full object-cover"
            />
          ) : (
            <div className="flex aspect-square items-center justify-center text-muted-foreground">
              <ImageIcon className="h-12 w-12" />
            </div>
          )}
        </div>

        <div className="grid content-start gap-4 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">Unit price</p>
              <p className="mt-1 text-xl font-semibold">
                {formatMoney(product.unit_price)}
              </p>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">Status</p>
              <p className="mt-1">
                <span
                  className={
                    product.active
                      ? 'rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700'
                      : 'rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground'
                  }
                >
                  {product.active ? 'Active' : 'Inactive'}
                </span>
              </p>
            </div>
          </div>

          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">Category</p>
            <p className="mt-1 font-semibold">{product.category_name}</p>
          </div>

          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">Description</p>
            <p className="mt-2 text-sm">
              {product.description || 'No description'}
            </p>
          </div>
        </div>
      </div>

      <section className="mt-6">
        <div className="mb-3 flex items-center gap-2">
          <Package className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Images</h2>
        </div>

        {images.length === 0 ? (
          <EmptyState
            title="No images"
            description="This product does not have any images yet."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {images.map((image) => (
              <figure key={image.id} className="overflow-hidden rounded-lg border">
                <img
                  src={image.image_url}
                  alt={image.alt_text || product.product_name}
                  className="aspect-square w-full object-cover"
                />
                <figcaption className="px-3 py-2 text-xs text-muted-foreground">
                  {image.alt_text || 'Product image'}
                  {image.is_primary ? ' - Primary' : ''}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      <ProductFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        product={product}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete product"
        description={`Delete "${product.product_name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
      />
    </div>
  )
}
