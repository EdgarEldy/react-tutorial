import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAuthStore } from '@/stores/auth.store'
import { useHasRole } from './useHasRole'

describe('useHasRole', () => {
  beforeEach(() => {
    useAuthStore.setState({ roles: [], permissions: [], isAuthenticated: false, isAdmin: false })
  })

  it('returns true when the user holds the exact role', () => {
    useAuthStore.setState({ roles: ['ADMIN'], isAuthenticated: true })
    const { result } = renderHook(() => useHasRole('ADMIN'))
    expect(result.current).toBe(true)
  })

  it('returns false when the user does not hold the role', () => {
    useAuthStore.setState({ roles: ['USER'], isAuthenticated: true })
    const { result } = renderHook(() => useHasRole('ADMIN'))
    expect(result.current).toBe(false)
  })

  it('returns false when the user is not authenticated', () => {
    const { result } = renderHook(() => useHasRole('ADMIN'))
    expect(result.current).toBe(false)
  })

  it('is case-insensitive', () => {
    useAuthStore.setState({ roles: ['ADMIN'], isAuthenticated: true })
    const { result } = renderHook(() => useHasRole('admin'))
    expect(result.current).toBe(true)
  })

  it('returns true when the user holds one of several roles', () => {
    useAuthStore.setState({ roles: ['USER', 'ADMIN'], isAuthenticated: true })
    const { result } = renderHook(() => useHasRole('ADMIN'))
    expect(result.current).toBe(true)
  })
})
