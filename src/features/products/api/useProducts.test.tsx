/**
 * Tests for src/features/products/api/useProducts.ts
 *
 * WHY these tests?
 * Product read hooks expose TanStack loading and data states while preserving
 * filter values in collection query keys and request parameters.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import React from 'react'

import { useProduct, useProducts } from './useProducts'
import type { ApiResponse, PageResponse } from '@/types/api'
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
})

function createWrapper(): React.ComponentType<{ children: React.ReactNode }> {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: queryClient }, children)
  }
}

describe('useProducts()', () => {
  it('is loading while the filtered product request is pending', () => {
    server.use(
      http.get(`${BASE}/products`, () => new Promise<never>(() => undefined)),
    )

    const { result } = renderHook(
      () => useProducts({
        page: 0,
        size: 10,
        categoryId: 2,
        productName: 'Mouse',
      }),
      { wrapper: createWrapper() },
    )

    expect(result.current.isLoading).toBe(true)
  })

  it('passes filter params and returns PageResponse data', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/products`, ({ request }) => {
        capturedUrl = request.url
        const page: PageResponse<ProductResponse> = {
          content: [PRODUCT],
          page: 1,
          size: 5,
          totalElements: 1,
          totalPages: 1,
        }
        return HttpResponse.json(ok(page))
      }),
    )

    const { result } = renderHook(
      () => useProducts({
        page: 1,
        size: 5,
        categoryId: 2,
        productName: 'Mouse',
        minPrice: 10,
        maxPrice: 40,
        sort: 'productName,asc',
      }),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(capturedUrl).toContain('categoryId=2')
    expect(capturedUrl).toContain('productName=Mouse')
    expect(capturedUrl).toContain('minPrice=10')
    expect(capturedUrl).toContain('maxPrice=40')
    expect(result.current.data?.content[0].product_name).toBe('Wireless Mouse')
  })

  it('exposes an error for failed collection requests', async () => {
    server.use(
      http.get(`${BASE}/products`, () =>
        HttpResponse.json(
          { success: false, message: 'Server error', data: null, timestamp: '' },
          { status: 500 },
        ),
      ),
    )

    const { result } = renderHook(
      () => useProducts({ page: 0, size: 10 }),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

describe('useProduct()', () => {
  it('does not fetch when id is undefined', () => {
    const { result } = renderHook(
      () => useProduct(undefined),
      { wrapper: createWrapper() },
    )

    expect(result.current.fetchStatus).toBe('idle')
  })

  it('returns product detail data when id is provided', async () => {
    server.use(
      http.get(`${BASE}/products/1`, () => HttpResponse.json(ok(PRODUCT))),
    )

    const { result } = renderHook(
      () => useProduct(1),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.product_name).toBe('Wireless Mouse')
  })
})
