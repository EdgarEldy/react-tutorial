/**
 * Tests for src/features/categories/api/useCategories.ts
 *
 * WHY these tests?
 * Category reads use TanStack Query for collections and detail responses.
 * These tests verify loading and successful data states plus disabled detail
 * fetching and the flat category selector representation.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import React from 'react'

import { useAllCategories, useCategories, useCategory } from './useCategories'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { CategoryResponse } from '../types'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const CATEGORY: CategoryResponse = {
  id: 1,
  category_name: 'Electronics',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  products: [],
}

function categoryPage(items: CategoryResponse[] = [CATEGORY]): PageResponse<CategoryResponse> {
  return {
    content: items,
    page: 0,
    size: 10,
    totalElements: items.length,
    totalPages: 1,
  }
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

describe('useCategories()', () => {
  it('is loading while the category page request is pending', () => {
    server.use(
      http.get(`${BASE}/categories`, () => new Promise<never>(() => undefined)),
    )

    const { result } = renderHook(
      () => useCategories({ page: 0, size: 10 }),
      { wrapper: createWrapper() },
    )

    expect(result.current.isLoading).toBe(true)
  })

  it('returns a PageResponse after a successful request', async () => {
    server.use(
      http.get(`${BASE}/categories`, () => HttpResponse.json(ok(categoryPage()))),
    )

    const { result } = renderHook(
      () => useCategories({ page: 0, size: 10 }),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.content[0].category_name).toBe('Electronics')
  })
})

describe('useAllCategories()', () => {
  it('returns the flat category array', async () => {
    server.use(
      http.get(`${BASE}/categories`, () =>
        HttpResponse.json(ok(categoryPage([CATEGORY, { ...CATEGORY, id: 2, category_name: 'Books' }]))),
      ),
    )

    const { result } = renderHook(() => useAllCategories(), { wrapper: createWrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(2)
  })
})

describe('useCategory()', () => {
  it('does not fetch when id is undefined', () => {
    const { result } = renderHook(() => useCategory(undefined), { wrapper: createWrapper() })

    expect(result.current.fetchStatus).toBe('idle')
  })

  it('returns category detail data when id is provided', async () => {
    server.use(
      http.get(`${BASE}/categories/1`, () => HttpResponse.json(ok(CATEGORY))),
    )

    const { result } = renderHook(() => useCategory(1), { wrapper: createWrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.id).toBe(1)
  })
})
