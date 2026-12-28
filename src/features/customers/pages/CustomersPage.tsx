/**
 * Paginated customer administration page.
 * WHY: Customer reads and ADMIN writes share one indigo table while search and pagination remain local UI state.
 */

import { Fragment, useEffect, useState } from 'react'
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
import { usePagination } from '@/hooks/usePagination'
import { useClampPage } from '@/hooks/useClampPage'
import { toast } from '@/lib/toast'
import type { AppError } from '@/types/api'
import { useCustomers } from '../api/useCustomers'
import { useDeleteCustomer } from '../api/useCustomerMutations'
import { CustomerFormDialog } from '../dialogs/CustomerFormDialog'
import type { CustomerResponse } from '../types'

/**
 * Render the authenticated customer collection with search and ADMIN actions.
 * @returns Customers page component
 */
export function CustomersPage(): JSX.Element {
  const { page, setPage, resetPage, params } = usePagination({ defaultSize: 10 })
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState<string | undefined>(undefined)
  const [formCustomer, setFormCustomer] = useState<CustomerResponse | null | undefined>(undefined)
  const [deleteTarget, setDeleteTarget] = useState<CustomerResponse | null>(null)
  const [rowError, setRowError] = useState<{ id: number; message: string } | null>(null)
  const deleteMutation = useDeleteCustomer()
  const customerQuery = useCustomers({ ...params, search })
  const isFormOpen = formCustomer !== undefined

  useEffect(() => {
    // Debouncing avoids a network request for every intermediate search keystroke.
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim() || undefined)
      resetPage()
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput, resetPage])

  /**
   * Confirm and submit the customer deletion mutation.
   * @returns Nothing
   */
  function handleDelete(): void {
    if (!deleteTarget) return
    const target = deleteTarget
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        setDeleteTarget(null)
        setRowError(null)
        toast.success('Customer deleted.')
      },
      onError: (error) => {
        const appError = error as unknown as AppError
        setDeleteTarget(null)
        setRowError({ id: target.id, message: appError.message })
      },
    })
  }

  const customers = customerQuery.data?.content ?? []
  const totalPages = customerQuery.data?.totalPages ?? 0
  useClampPage(page, customerQuery.data?.totalPages, setPage)

  return (
    <div className="p-6">
      <PageHeader
        title="Customers"
        description="Browse customer records and their order activity."
        actions={
          <HasRole role="ADMIN">
            <Button size="sm" onClick={() => setFormCustomer(null)}>
              Create customer
            </Button>
          </HasRole>
        }
      />

      <div className="mb-4">
        <Input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search customer name"
          aria-label="Search customer name"
          className="w-full md:max-w-sm"
        />
      </div>

      {customerQuery.isLoading && <LoadingSpinner label="Loading customers" />}
      {customerQuery.isError && (
        <ErrorBanner
          error={customerQuery.error}
          onRetry={() => void customerQuery.refetch()}
        />
      )}

      {!customerQuery.isLoading && !customerQuery.isError && customers.length === 0 && (
        <EmptyState
          title="No customers found"
          description="Adjust the search or create the first customer."
          action={
            <HasRole role="ADMIN">
              <Button size="sm" onClick={() => setFormCustomer(null)}>
                Create customer
              </Button>
            </HasRole>
          }
        />
      )}

      {!customerQuery.isLoading && !customerQuery.isError && customers.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Name</th>
                  <th className="px-4 py-3 text-left font-medium">Email</th>
                  <th className="px-4 py-3 text-left font-medium">Telephone</th>
                  <th className="px-4 py-3 text-left font-medium">Address</th>
                  <HasRole role="ADMIN">
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </HasRole>
                </tr>
              </thead>
              <tbody className="divide-y">
                {customers.map((customer) => {
                  const thisRowError =
                    rowError?.id === customer.id ? rowError.message : null
                  return (
                    <Fragment key={customer.id}>
                      <tr className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">
                          <Link
                            to={`/customers/${customer.id}`}
                            className="text-primary underline-offset-4 hover:underline"
                          >
                            {customer.first_name} {customer.last_name}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{customer.email}</td>
                        <td className="px-4 py-3 text-muted-foreground">{customer.telephone}</td>
                        <td className="max-w-xs px-4 py-3 text-muted-foreground">
                          {customer.address}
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
                                  onClick={() => setFormCustomer(customer)}
                                >
                                  <Pencil className="mr-2 h-4 w-4" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  onClick={() => setDeleteTarget(customer)}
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
                          <td colSpan={5} className="px-4 py-2 text-sm text-destructive">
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

      <CustomerFormDialog
        open={isFormOpen}
        onClose={() => setFormCustomer(undefined)}
        customer={formCustomer ?? null}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete customer"
        description={`Delete "${deleteTarget ? `${deleteTarget.first_name} ${deleteTarget.last_name}` : ''}"? This action cannot be undone.`}
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
      />
    </div>
  )
}
