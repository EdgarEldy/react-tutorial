import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import React from 'react'
import type { ApiResponse } from '@/types/api'
import type { CartResponse, OrderResponse } from '../types'
import { useAddCartItem, useCheckout, useDeleteOrder, useUpdateOrder, useUpdateOrderStatus } from './useOrderMutations'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}
const CART: CartResponse = { id: 1, items: [], total: 0 }
const ORDER: OrderResponse = {
  id: 9,
  order_number: 'ORD-9',
  status: 'PENDING',
  customer: { id: 1, first_name: 'Ada', last_name: 'Lovelace', telephone: '+44', email: 'ada@example.com', address: 'London' },
  product: { id: 10, product_name: 'Laptop', unit_price: 125, description: 'Portable', active: true, category_id: 1, category_name: 'Computers', images: [] },
  quantity: 2,
  total_amount: 250,
  items: [],
}
const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
beforeEach(() => localStorage.setItem('token', 'fake.jwt.token'))
afterEach(() => {
  server.resetHandlers()
  localStorage.removeItem('token')
  vi.restoreAllMocks()
})

function createWrapper(): { wrapper: React.ComponentType<{ children: React.ReactNode }>; queryClient: QueryClient } {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: queryClient }, children)
  }
  return { wrapper: Wrapper, queryClient }
}

describe('order and cart mutations', () => {
  it('adds a cart item and invalidates the cart key', async () => {
    server.use(http.post(`${BASE}/cart/items`, () => HttpResponse.json(ok(CART))))
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useAddCartItem(), { wrapper: setup.wrapper })
    await result.current.mutateAsync({ product_id: 10, quantity: 2 })
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['cart', 'current'] }))
  })

  it('checkouts and invalidates cart and order roots', async () => {
    server.use(http.post(`${BASE}/orders`, () => HttpResponse.json(ok(ORDER), { status: 201 })))
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useCheckout(), { wrapper: setup.wrapper })
    await result.current.mutateAsync()
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['cart', 'current'] }))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['orders'] })
  })

  it('updates an order and invalidates collection and detail caches', async () => {
    server.use(http.put(`${BASE}/orders/9`, () => HttpResponse.json(ok(ORDER))))
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useUpdateOrder(), { wrapper: setup.wrapper })
    await result.current.mutateAsync({ id: 9, body: { customer_id: 1, product_id: 10, quantity: 2 } })
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['orders'] }))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['orders', 'detail', 9] })
  })

  it('updates status and invalidates collection and detail caches', async () => {
    server.use(http.patch(`${BASE}/orders/9/status`, () => HttpResponse.json(ok({ ...ORDER, status: 'CONFIRMED' }))))
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useUpdateOrderStatus(), { wrapper: setup.wrapper })
    await result.current.mutateAsync({ id: 9, body: { status: 'CONFIRMED' } })
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['orders'] }))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['orders', 'detail', 9] })
  })

  it('deletes an order and invalidates the order collection', async () => {
    server.use(http.delete(`${BASE}/orders/9`, () => HttpResponse.json(ok(null))))
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useDeleteOrder(), { wrapper: setup.wrapper })
    await result.current.mutateAsync(9)
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['orders'] }))
  })

  it('captures mutation AppErrors', async () => {
    server.use(http.post(`${BASE}/orders`, () => HttpResponse.json(
      { success: false, message: 'Cart is empty', data: null, timestamp: '' },
      { status: 422 },
    )))
    const setup = createWrapper()
    const { result } = renderHook(() => useCheckout(), { wrapper: setup.wrapper })
    await expect(result.current.mutateAsync()).rejects.toMatchObject({
      kind: 'BUSINESS_RULE',
      message: 'Cart is empty',
    })
  })
})
