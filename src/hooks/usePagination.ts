/**
 * usePagination hook -- encapsulates page, size and sort state.
 *
 * WHY a dedicated hook for pagination?
 * Every list page has the same state needs: current page number, page size
 * and optional sort string. Without this hook each page component would
 * repeat the same useState declarations and the same "reset page to 0 on
 * filter change" logic, leading to subtle inconsistencies.
 *
 * The backend uses 0-based pages (`page=0` is the first page). This hook
 * exposes a 0-based API so callers pass the value directly to Axios `params`.
 *
 * Filter changes reset the page to 0 automatically: when a user changes a
 * filter, the result count changes and showing page 3 of a 2-page result
 * would be confusing.
 *
 * Usage:
 *   const { page, size, sort, setPage, setSize, setSort, resetPage, params } =
 *     usePagination({ defaultSize: 10 })
 *   // Pass `params` directly to the service: getProducts({ ...filters, ...params })
 */

import { useCallback, useState } from 'react'

/** Options for configuring the initial pagination state. */
export interface UsePaginationOptions {
  /** Initial page index (0-based). Defaults to 0. */
  defaultPage?: number
  /** Initial page size. Defaults to 10. */
  defaultSize?: number
  /** Initial sort string, e.g. 'productName,asc'. Defaults to undefined. */
  defaultSort?: string
}

/** The shape returned by usePagination. */
export interface PaginationState {
  /** Current page index (0-based, matches backend `page` param). */
  page: number
  /** Current page size. */
  size: number
  /** Current sort string (e.g. 'name,asc'), or undefined for default sort. */
  sort: string | undefined
  /** Navigate to a specific page. */
  setPage: (page: number) => void
  /** Change the page size and reset to page 0. */
  setSize: (size: number) => void
  /** Change the sort and reset to page 0. */
  setSort: (sort: string | undefined) => void
  /**
   * Reset the page to 0.
   * Call this whenever a filter changes so the user starts at page 1 of
   * the filtered results rather than a potentially non-existent page.
   */
  resetPage: () => void
  /**
   * Ready-to-use Axios params object.
   * Pass this spread into the service's params to avoid manually picking
   * each field. Falsy values (undefined sort) are omitted automatically.
   *
   * @example
   *   getProducts({ categoryId, ...params })
   */
  params: { page: number; size: number; sort?: string }
}

/**
 * Manage page, size and sort state for paginated list views.
 *
 * @param options - Initial pagination settings
 * @returns {PaginationState} Current state and setter actions
 */
export function usePagination(options: UsePaginationOptions = {}): PaginationState {
  const { defaultPage = 0, defaultSize = 10, defaultSort } = options

  const [page, setPageState] = useState<number>(defaultPage)
  const [size, setSizeState] = useState<number>(defaultSize)
  const [sort, setSortState] = useState<string | undefined>(defaultSort)

  /** Navigate to a specific page without changing size or sort. */
  const setPage = useCallback((p: number) => {
    setPageState(p)
  }, [])

  /** Change the page size and reset to page 0 (results changed). */
  const setSize = useCallback((s: number) => {
    setSizeState(s)
    // Reset to first page when size changes: the total pages may decrease
    // and the current page might no longer exist.
    setPageState(0)
  }, [])

  /** Change the sort expression and reset to page 0. */
  const setSort = useCallback((s: string | undefined) => {
    setSortState(s)
    setPageState(0)
  }, [])

  /** Reset page to 0, typically called when a filter changes. */
  const resetPage = useCallback(() => {
    setPageState(0)
  }, [])

  // Build the Axios params object. Omit 'sort' when undefined so the backend
  // uses its default sort and no empty 'sort=' query param appears in the URL.
  const params: { page: number; size: number; sort?: string } = {
    page,
    size,
    ...(sort !== undefined ? { sort } : {}),
  }

  return { page, size, sort, setPage, setSize, setSort, resetPage, params }
}
