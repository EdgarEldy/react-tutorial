/**
 * Tests for src/features/products/api/useProductMutations.ts
 *
 * WHY these tests?
 * Product writes must invoke the correct service operations and invalidate
 * shared collection and detail cache entries after successful mutations.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import React from 'react'

import {
  useCreateProduct,
  useDeleteProduct,
  useUpdateProduct,
} from './useProductMutations'
import type { ApiResponse } from '@/types/api'
import type { ProductResponse } from '../types'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const PRODUCT: ProductResponse = {
  id: 1,
  product_name: 'Wireless Mouse',
  unit_price: 29.99,
  description: 'Compact mouse',
  active: true,
  category_id: 2,
  category_name: 'Accessories',
  images: [],
}

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(() => {
  localStorage.setItem('token', 'fake.jwt.token')
})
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

describe('useCreateProduct()', () => {
  it('creates a product and invalidates product queries', async () => {
    server.use(
      http.post(`${BASE}/products`, () => HttpResponse.json(ok(PRODUCT), { status: 201 })),
    )
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useCreateProduct(), { wrapper: setup.wrapper })

    await result.current.mutateAsync({
      category_id: 2,
      product_name: 'Wireless Mouse',
      unit_price: 29.99,
    })

    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['products'],
    }))
  })
})

describe('useUpdateProduct()', () => {
  it('updates a product and invalidates collection and detail queries', async () => {
    server.use(
      http.put(`${BASE}/products/1`, () =>
        HttpResponse.json(ok({ ...PRODUCT, unit_price: 34.99 })),
      ),
    )
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useUpdateProduct(), { wrapper: setup.wrapper })

    await result.current.mutateAsync({
      id: 1,
      body: {
        category_id: 2,
        product_name: 'Wireless Mouse',
        unit_price: 34.99,
      },
    })

    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['products'] })
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: ['products', 'detail', 1],
      })
    })
  })

  it('propagates a 409 CONFLICT AppError', async () => {
    server.use(
      http.put(`${BASE}/products/1`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Product changed elsewhere',
            data: null,
            timestamp: '',
          },
          { status: 409 },
        ),
      ),
    )
    const setup = createWrapper()
    const { result } = renderHook(() => useUpdateProduct(), { wrapper: setup.wrapper })

    await expect(result.current.mutateAsync({
      id: 1,
      body: {
        category_id: 2,
        product_name: 'Wireless Mouse',
        unit_price: 29.99,
      },
    })).rejects.toMatchObject({
      kind: 'CONFLICT',
      status: 409,
    })
  })
})

describe('useDeleteProduct()', () => {
  it('deletes a product and invalidates product queries', async () => {
    server.use(
      http.delete(`${BASE}/products/1`, () => HttpResponse.json(ok(null))),
    )
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useDeleteProduct(), { wrapper: setup.wrapper })

    await result.current.mutateAsync(1)

    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['products'],
    }))
  })
})
