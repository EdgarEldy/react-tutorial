/**
 * Paginated category administration page.
 * WHY: Public category reads and ADMIN writes share one visible table while
 * preserving detail navigation and toast-based deletion feedback.
 *
 * This page owns confirmation and mutation callbacks. 422 responses use the
 * shared toast rather than changing the table structure or removing a row.
 */

import { useState } from 'react'
import { Link } from 'react-router'
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { HasRole } from '@/components/auth/HasRole'
import { PageHeader } from '@/components/ui/PageHeader'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { usePagination } from '@/hooks/usePagination'
import { toast } from '@/lib/toast'
import type { AppError } from '@/types/api'
import { useCategories } from '../api/useCategories'
import { useDeleteCategory } from '../api/useCategoryMutations'
import { CategoryFormDialog } from '../dialogs/CategoryFormDialog'
import type { CategoryResponse } from '../types'

/**
 * Render the public category collection with ADMIN-only create and row actions.
 * @returns Categories page component
 */
export function CategoriesPage(): JSX.Element {
  const { params, page, setPage } = usePagination({ defaultSize: 10 })
  const { data, isLoading, isError, error, refetch } = useCategories(params)
  const [formCategory, setFormCategory] = useState<CategoryResponse | null | undefined>(undefined)
  const [deleteTarget, setDeleteTarget] = useState<CategoryResponse | null>(null)
  const [rowError, setRowError] = useState<{ id: number; message: string } | null>(null)
  const deleteMutation = useDeleteCategory()
  const isFormOpen = formCategory !== undefined

  /**
   * Confirm and submit the category deletion mutation.
   * @returns Nothing
   */
  function handleDelete(): void {
    if (!deleteTarget) return
    const target = deleteTarget
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        setDeleteTarget(null)
        setRowError(null)
        toast.success('Category deleted.')
      },
      onError: (err) => {
        const appError = err as unknown as AppError
        setDeleteTarget(null)
        if (appError.kind === 'BUSINESS_RULE') {
          setRowError({ id: target.id, message: appError.message })
          return
        }
        toast.error(appError.message)
      },
    })
  }

  const categories = data?.content ?? []
  const totalPages = data?.totalPages ?? 0

  return (
    <div className="p-6">
      <PageHeader
        title="Categories"
        description="Browse product categories and manage category records."
        actions={
          <HasRole role="ADMIN">
            <Button size="sm" onClick={() => setFormCategory(null)}>
              Create category
            </Button>
          </HasRole>
        }
      />

      {isLoading && <LoadingSpinner />}
      {isError && <ErrorBanner error={error} onRetry={() => void refetch()} />}

      {!isLoading && !isError && categories.length === 0 && (
        <EmptyState
          title="No categories found"
          description="Create the first category to get started."
          action={
            <HasRole role="ADMIN">
              <Button size="sm" onClick={() => setFormCategory(null)}>
                Create category
              </Button>
            </HasRole>
          }
        />
      )}

      {!isLoading && !isError && categories.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Category name</th>
                  <th className="px-4 py-3 text-left font-medium">Products</th>
                  <th className="px-4 py-3 text-left font-medium">Created</th>
                  <HasRole role="ADMIN">
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </HasRole>
                </tr>
              </thead>
              <tbody className="divide-y">
                {categories.map((category) => {
                  const thisRowError =
                    rowError?.id === category.id ? rowError.message : null
                  return (
                    <>
                      <tr key={category.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">
                          <Link
                            to={`/categories/${category.id}`}
                            className="text-primary underline-offset-4 hover:underline"
                          >
                            {category.category_name}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {category.products.length}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {new Date(category.created_at).toLocaleDateString()}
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
                                  onClick={() => setFormCategory(category)}
                                >
                                  <Pencil className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => {
                                    setRowError(null)
                                    setDeleteTarget(category)
                                  }}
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
                        <tr key={`${category.id}-error`}>
                          <HasRole role="ADMIN">
                            <td colSpan={4} className="px-4 pb-3 text-sm text-destructive">
                              {thisRowError}
                            </td>
                          </HasRole>
                        </tr>
                      )}
                    </>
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

      <CategoryFormDialog
        open={isFormOpen}
        onClose={() => setFormCategory(undefined)}
        category={formCategory ?? null}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete category"
        description={`Delete "${deleteTarget?.category_name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
      />
    </div>
  )
}
