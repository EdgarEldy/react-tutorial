import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAuthStore } from '@/stores/auth.store'
import { useHasPermission } from './useHasPermission'

describe('useHasPermission', () => {
  beforeEach(() => {
    useAuthStore.setState({ roles: [], permissions: [], isAuthenticated: false, isAdmin: false })
  })

  it('returns true when the user holds the exact permission', () => {
    useAuthStore.setState({ permissions: ['PRODUCT:READ'], isAuthenticated: true })
    const { result } = renderHook(() => useHasPermission('PRODUCT:READ'))
    expect(result.current).toBe(true)
  })

  it('returns false when the user does not hold the permission', () => {
    useAuthStore.setState({ permissions: ['PRODUCT:READ'], isAuthenticated: true })
    const { result } = renderHook(() => useHasPermission('PRODUCT:WRITE'))
    expect(result.current).toBe(false)
  })

  it('returns false when the user is not authenticated', () => {
    const { result } = renderHook(() => useHasPermission('PRODUCT:READ'))
    expect(result.current).toBe(false)
  })

  it('is case-insensitive', () => {
    useAuthStore.setState({ permissions: ['PRODUCT:READ'], isAuthenticated: true })
    const { result } = renderHook(() => useHasPermission('product:read'))
    expect(result.current).toBe(true)
  })

  it('returns true when the user holds one of several permissions', () => {
    useAuthStore.setState({ permissions: ['PRODUCT:READ', 'PRODUCT:WRITE'], isAuthenticated: true })
    const { result } = renderHook(() => useHasPermission('PRODUCT:WRITE'))
    expect(result.current).toBe(true)
  })
})
