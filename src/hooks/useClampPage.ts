import { useEffect } from 'react'

/**
 * Moves back to the last existing page when a deletion leaves the current one empty.
 *
 * @param page - Current zero-based page
 * @param totalPages - Page count from the server, undefined while loading
 * @param setPage - Page setter from usePagination
 */
export function useClampPage(page: number, totalPages: number | undefined, setPage: (page: number) => void): void {
  useEffect(() => {
    if (totalPages !== undefined && page > 0 && page >= totalPages) {
      setPage(Math.max(totalPages - 1, 0))
    }
  }, [page, totalPages, setPage])
}
