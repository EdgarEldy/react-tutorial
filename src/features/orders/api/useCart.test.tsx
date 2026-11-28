import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import React from 'react'
import type { ApiResponse } from '@/types/api'
import type { CartResponse } from '../types'
import { useCart } from './useCart'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}
const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
beforeEach(() => localStorage.setItem('token', 'fake.jwt.token'))
afterEach(() => {
  server.resetHandlers()
  localStorage.removeItem('token')
})

function wrapper(): React.ComponentType<{ children: React.ReactNode }> {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

describe('useCart()', () => {
  it('exposes loading while the cart is pending', () => {
    server.use(http.get(`${BASE}/cart`, () => new Promise<never>(() => undefined)))
    const { result } = renderHook(() => useCart(), { wrapper: wrapper() })
    expect(result.current.isLoading).toBe(true)
  })

  it('returns cart data and an estimate total', async () => {
    const cart: CartResponse = { id: 1, items: [], total: 0 }
    server.use(http.get(`${BASE}/cart`, () => HttpResponse.json(ok(cart))))
    const { result } = renderHook(() => useCart(), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(cart)
  })

  it('exposes errors from failed cart requests', async () => {
    server.use(http.get(`${BASE}/cart`, () => HttpResponse.json(
      { success: false, message: 'Server error', data: null, timestamp: '' },
      { status: 500 },
    )))
    const { result } = renderHook(() => useCart(), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})
