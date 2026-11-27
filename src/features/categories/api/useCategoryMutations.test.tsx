/**
 * Tests for src/features/categories/api/useCategoryMutations.ts
 *
 * WHY these tests?
 * Category mutations must call the correct service operation and invalidate
 * the shared category cache after a successful create, update, or delete.
 * These tests also verify 422 business rule errors reach mutation callers.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import React from 'react'

import { useCreateCategory, useDeleteCategory, useUpdateCategory } from './useCategoryMutations'
import type { ApiResponse, AppError } from '@/types/api'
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

describe('useCreateCategory()', () => {
  it('creates a category and invalidates category queries', async () => {
    server.use(
      http.post(`${BASE}/categories`, () => HttpResponse.json(ok(CATEGORY), { status: 201 })),
    )
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useCreateCategory(), { wrapper: setup.wrapper })

    await result.current.mutateAsync({ category_name: 'Electronics' })

    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['categories'],
    }))
  })

  it('propagates a 422 AppError', async () => {
    server.use(
      http.post(`${BASE}/categories`, () =>
        HttpResponse.json(
          { success: false, message: 'Category already exists', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    const setup = createWrapper()
    const { result } = renderHook(() => useCreateCategory(), { wrapper: setup.wrapper })

    await expect(result.current.mutateAsync({ category_name: 'Electronics' })).rejects.toMatchObject({
      kind: 'BUSINESS_RULE',
    })
  })
})

describe('useUpdateCategory()', () => {
  it('updates a category and invalidates category queries', async () => {
    const updated = { ...CATEGORY, category_name: 'Computers' }
    server.use(
      http.put(`${BASE}/categories/1`, () => HttpResponse.json(ok(updated))),
    )
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useUpdateCategory(), { wrapper: setup.wrapper })

    await result.current.mutateAsync({
      id: 1,
      body: { category_name: 'Computers' },
    })

    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['categories'],
    }))
  })
})

describe('useDeleteCategory()', () => {
  it('deletes a category and invalidates category queries', async () => {
    server.use(
      http.delete(`${BASE}/categories/1`, () => HttpResponse.json(ok(null))),
    )
    const setup = createWrapper()
    const invalidate = vi.spyOn(setup.queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useDeleteCategory(), { wrapper: setup.wrapper })

    await result.current.mutateAsync(1)

    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['categories'],
    }))
  })

  it('propagates a 422 AppError for a category with products', async () => {
    server.use(
      http.delete(`${BASE}/categories/1`, () =>
        HttpResponse.json(
          { success: false, message: 'Category still has products', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    const setup = createWrapper()
    const { result } = renderHook(() => useDeleteCategory(), { wrapper: setup.wrapper })

    await expect(result.current.mutateAsync(1)).rejects.toMatchObject({
      kind: 'BUSINESS_RULE',
      message: 'Category still has products',
    } as Partial<AppError>)
  })
})
