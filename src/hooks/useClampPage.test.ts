import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useClampPage } from './useClampPage'

describe('useClampPage()', () => {
  it('goes back to the last page when the current one no longer exists', () => {
    const setPage = vi.fn()
    renderHook(() => useClampPage(2, 2, setPage))
    expect(setPage).toHaveBeenCalledWith(1)
  })

  it('does nothing while the page exists or the data is loading', () => {
    const setPage = vi.fn()
    renderHook(() => useClampPage(1, 2, setPage))
    renderHook(() => useClampPage(3, undefined, setPage))
    expect(setPage).not.toHaveBeenCalled()
  })
})
