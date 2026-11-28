import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import React from 'react'

import {
  useCreateCustomer,
  useDeleteCustomer,
  useUpdateCustomer,
} from './useCustomerMutations'
import type { ApiResponse } from '@/types/api'
import type { CustomerRequest, CustomerResponse } from '../types'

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

const BODY: CustomerRequest = {
  first_name: 'Ada',
  last_name: 'Lovelace',
  telephone: '+44 1234 567890',
  email: 'ada@example.com',
  address: 'London',
}

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(() => localStorage.setItem('token', 'fake.jwt.token'))
afterEach(() => {
  server.resetHandlers()
  localStorage.removeItem('token')
  vi.restoreAllMocks()
})

function createWrapper(): {
  wrapper: React.ComponentType<{ children: React.ReactNode }>
  queryClient: QueryClient
} {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: queryClient }, children)
  }
  return { wrapper: Wrapper, queryClient }
}

describe('useCreateCustomer()', () => {
  it('creates a customer and invalidates customer queries', async () => {
    server.use(
      http.post(`${BASE}/customers`, () =>
        HttpResponse.json(ok(CUSTOMER), { status: 201 }),
      ),
    )
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useCreateCustomer(), { wrapper: setup.wrapper })

    await result.current.mutateAsync(BODY)

    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['customers'],
    }))
  })

  it('propagates a duplicate email 422 AppError', async () => {
    server.use(
      http.post(`${BASE}/customers`, () =>
        HttpResponse.json(
          { success: false, message: 'Email already exists', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    const setup = createWrapper()
    const { result } = renderHook(() => useCreateCustomer(), { wrapper: setup.wrapper })

    await expect(result.current.mutateAsync(BODY)).rejects.toMatchObject({
      kind: 'BUSINESS_RULE',
      message: 'Email already exists',
    })
  })
})

describe('useUpdateCustomer()', () => {
  it('updates a customer and invalidates customer queries', async () => {
    server.use(
      http.put(`${BASE}/customers/1`, () =>
        HttpResponse.json(ok({ ...CUSTOMER, address: 'Oxford' })),
      ),
    )
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useUpdateCustomer(), { wrapper: setup.wrapper })

    await result.current.mutateAsync({
      id: 1,
      body: { ...BODY, address: 'Oxford' },
    })

    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['customers'],
    }))
  })
})

describe('useDeleteCustomer()', () => {
  it('deletes a customer and invalidates customer queries', async () => {
    server.use(
      http.delete(`${BASE}/customers/1`, () => HttpResponse.json(ok(null))),
    )
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useDeleteCustomer(), { wrapper: setup.wrapper })

    await result.current.mutateAsync(1)

    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['customers'],
    }))
  })
})
