/**
 * Tests for src/features/permissions/api/usePermissions.ts
 *
 * WHY these tests?
 * usePermissions and useAllPermissions wrap TanStack Query's useQuery. These
 * tests verify that data is populated on success, isError is true on failure,
 * and useAllPermissions returns a flat PermissionResponse[] (not a page wrapper).
 */

import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import React from 'react'

import { usePermissions, useAllPermissions } from './usePermissions'
import type { ApiResponse, PageResponse, PermissionResponse } from '@/types/api'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const PERM: PermissionResponse = { id: 1, resource: 'PRODUCT', action: 'READ' }

function permsPage(items: PermissionResponse[] = [PERM]): PageResponse<PermissionResponse> {
  return { content: items, page: 0, size: 20, totalElements: items.length, totalPages: 1 }
}

// ---------------------------------------------------------------------------
// MSW
// ---------------------------------------------------------------------------

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(() => { localStorage.setItem('token', 'fake.jwt.token') })
afterEach(() => {
  server.resetHandlers()
  localStorage.removeItem('token')
})

// ---------------------------------------------------------------------------
// Wrapper
// ---------------------------------------------------------------------------

function createWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: qc }, children)
  }
}

// ---------------------------------------------------------------------------
// usePermissions()
// ---------------------------------------------------------------------------

describe('usePermissions()', () => {
  it('returns isLoading true before the request resolves', () => {
    server.use(
      http.get(`${BASE}/permissions`, () => new Promise<never>(() => undefined)),
    )
    const { result } = renderHook(
      () => usePermissions({ page: 0, size: 20 }),
      { wrapper: createWrapper() },
    )
    expect(result.current.isLoading).toBe(true)
  })

  it('returns a PageResponse containing permissions after a successful fetch', async () => {
    server.use(
      http.get(`${BASE}/permissions`, () => HttpResponse.json(ok(permsPage()))),
    )
    const { result } = renderHook(
      () => usePermissions({ page: 0, size: 20 }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.content).toHaveLength(1)
    expect(result.current.data?.content[0].resource).toBe('PRODUCT')
    expect(result.current.data?.content[0].action).toBe('READ')
  })

  it('returns isError true when the request fails', async () => {
    server.use(
      http.get(`${BASE}/permissions`, () =>
        HttpResponse.json(
          { success: false, message: 'Forbidden', data: null, timestamp: '' },
          { status: 403 },
        ),
      ),
    )
    const { result } = renderHook(
      () => usePermissions({ page: 0, size: 20 }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

// ---------------------------------------------------------------------------
// useAllPermissions()
// ---------------------------------------------------------------------------

describe('useAllPermissions()', () => {
  it('returns a flat PermissionResponse[] after a successful fetch', async () => {
    const perms = [PERM, { id: 2, resource: 'PRODUCT', action: 'WRITE' }]
    server.use(
      http.get(`${BASE}/permissions`, () =>
        HttpResponse.json(
          ok({ content: perms, page: 0, size: 1000, totalElements: 2, totalPages: 1 }),
        ),
      ),
    )
    const { result } = renderHook(() => useAllPermissions(), { wrapper: createWrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    // useAllPermissions returns the flat content array, not a PageResponse
    expect(Array.isArray(result.current.data)).toBe(true)
    expect(result.current.data).toHaveLength(2)
    expect(result.current.data?.[1].action).toBe('WRITE')
  })

  it('returns isError true when the request fails', async () => {
    server.use(
      http.get(`${BASE}/permissions`, () =>
        HttpResponse.json(
          { success: false, message: 'Server error', data: null, timestamp: '' },
          { status: 500 },
        ),
      ),
    )
    const { result } = renderHook(() => useAllPermissions(), { wrapper: createWrapper() })
    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})
