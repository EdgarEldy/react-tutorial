import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import React from 'react'

import { useCustomer, useCustomerOrders, useCustomers } from './useCustomers'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { CustomerResponse, OrderResponse } from '../types'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const CUSTOMER: CustomerResponse = {
  id: 1,
  first_name: 'Ada',
  last_name: 'Lovelace',
  telephone: '+44 1234 567890',
  email: 'ada@example.com',
  address: 'London',
  products: [],
  total: 0,
}

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(() => localStorage.setItem('token', 'fake.jwt.token'))
afterEach(() => {
  server.resetHandlers()
  localStorage.removeItem('token')
})

function createWrapper(): React.ComponentType<{ children: React.ReactNode }> {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

describe('useCustomers()', () => {
  it('exposes loading while the customer page request is pending', () => {
    server.use(
      http.get(`${BASE}/customers`, () => new Promise<never>(() => undefined)),
    )

    const { result } = renderHook(
      () => useCustomers({ page: 0, size: 10 }),
      { wrapper: createWrapper() },
    )

    expect(result.current.isLoading).toBe(true)
  })

  it('returns customer data after a successful request', async () => {
    const page: PageResponse<CustomerResponse> = {
      content: [CUSTOMER],
      page: 0,
      size: 10,
      totalElements: 1,
      totalPages: 1,
    }
    server.use(
      http.get(`${BASE}/customers`, () => HttpResponse.json(ok(page))),
    )

    const { result } = renderHook(
      () => useCustomers({ page: 0, size: 10 }),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.content[0].email).toBe('ada@example.com')
  })

  it('passes search in the customer query key and request params', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/customers`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok({
          content: [CUSTOMER],
          page: 0,
          size: 10,
          totalElements: 1,
          totalPages: 1,
        }))
      }),
    )

    const params = { page: 0, size: 10, search: 'Ada' }
    const { result } = renderHook(
      () => useCustomers(params),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(capturedUrl).toContain('search=Ada')
  })
})

describe('useCustomer()', () => {
  it('does not fetch when id is undefined', () => {
    const { result } = renderHook(
      () => useCustomer(undefined),
      { wrapper: createWrapper() },
    )

    expect(result.current.fetchStatus).toBe('idle')
  })

  it('returns customer detail data when id is provided', async () => {
    server.use(
      http.get(`${BASE}/customers/1`, () => HttpResponse.json(ok(CUSTOMER))),
    )

    const { result } = renderHook(
      () => useCustomer(1),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.id).toBe(1)
  })
})

describe('useCustomerOrders()', () => {
  it('does not fetch when customer id is undefined', () => {
    const { result } = renderHook(
      () => useCustomerOrders(undefined, { page: 0, size: 10 }),
      { wrapper: createWrapper() },
    )

    expect(result.current.fetchStatus).toBe('idle')
  })

  it('returns paginated order data for a customer', async () => {
    const order: OrderResponse = {
      id: 9,
      order_number: 'ORD-9',
      status: 'PENDING',
      customer: {
        id: 1,
        first_name: 'Ada',
        last_name: 'Lovelace',
        telephone: '+44 1234 567890',
        email: 'ada@example.com',
        address: 'London',
      },
      product: {
        id: 10,
        product_name: 'Laptop',
        unit_price: 100,
        description: 'Portable',
        active: true,
        category_id: 1,
        category_name: 'Computers',
        images: [],
      },
      quantity: 1,
      total_amount: 100,
      items: [],
    }
    server.use(
      http.get(`${BASE}/customers/1/orders`, () =>
        HttpResponse.json(ok({
          content: [order],
          page: 0,
          size: 10,
          totalElements: 1,
          totalPages: 1,
        })),
      ),
    )

    const { result } = renderHook(
      () => useCustomerOrders(1, { page: 0, size: 10 }),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.content[0].order_number).toBe('ORD-9')
  })
})
