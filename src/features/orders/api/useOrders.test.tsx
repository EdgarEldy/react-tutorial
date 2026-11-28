import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import React from 'react'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { OrderResponse } from '../types'
import { useOrder, useOrders } from './useOrders'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}
const ORDER: OrderResponse = {
  id: 9,
  order_number: 'ORD-9',
  status: 'CONFIRMED',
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
})

function wrapper(): React.ComponentType<{ children: React.ReactNode }> {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

describe('useOrders()', () => {
  it('exposes loading while the filtered order request is pending', () => {
    server.use(http.get(`${BASE}/orders`, () => new Promise<never>(() => undefined)))
    const { result } = renderHook(
      () => useOrders({ page: 0, size: 10, customerId: 1, productId: 10 }),
      { wrapper: wrapper() },
    )
    expect(result.current.isLoading).toBe(true)
  })

  it('passes filters and returns flat PageResponse data', async () => {
    let url = ''
    server.use(http.get(`${BASE}/orders`, ({ request }) => {
      url = request.url
      const page: PageResponse<OrderResponse> = { content: [ORDER], page: 0, size: 10, totalElements: 1, totalPages: 1 }
      return HttpResponse.json(ok(page))
    }))
    const { result } = renderHook(
      () => useOrders({ page: 0, size: 10, customerId: 1, productId: 10 }),
      { wrapper: wrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(url).toContain('customerId=1')
    expect(url).toContain('productId=10')
    expect(result.current.data?.content).toEqual([ORDER])
  })

  it('exposes errors for failed collection requests', async () => {
    server.use(http.get(`${BASE}/orders`, () => HttpResponse.json(
      { success: false, message: 'Server error', data: null, timestamp: '' },
      { status: 500 },
    )))
    const { result } = renderHook(() => useOrders({ page: 0, size: 10 }), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

describe('useOrder()', () => {
  it('does not fetch when id is undefined', () => {
    const { result } = renderHook(() => useOrder(undefined), { wrapper: wrapper() })
    expect(result.current.fetchStatus).toBe('idle')
  })

  it('returns order detail data when id is provided', async () => {
    server.use(http.get(`${BASE}/orders/9`, () => HttpResponse.json(ok(ORDER))))
    const { result } = renderHook(() => useOrder(9), { wrapper: wrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.order_number).toBe('ORD-9')
  })
})
