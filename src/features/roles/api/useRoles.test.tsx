/**
 * Tests for src/features/roles/api/useRoles.ts
 *
 * WHY these tests?
 * useRoles and useAllRoles wrap TanStack Query's useQuery. These tests verify:
 * - data is populated when requests succeed
 * - isError is true when requests fail
 * - useAllRoles returns a flat RoleResponse[] (not a PageResponse wrapper)
 */

import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import React from 'react'

import { useRoles, useAllRoles } from './useRoles'
import type { ApiResponse, PageResponse, RoleResponse } from '@/types/api'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const ROLE: RoleResponse = { id: 1, role_name: 'ADMIN', permissions: [] }

function rolesPage(items: RoleResponse[] = [ROLE]): PageResponse<RoleResponse> {
  return { content: items, page: 0, size: 10, totalElements: items.length, totalPages: 1 }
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
// useRoles()
// ---------------------------------------------------------------------------

describe('useRoles()', () => {
  it('returns isLoading true before the request resolves', () => {
    server.use(
      http.get(`${BASE}/roles`, () => new Promise<never>(() => undefined)),
    )
    const { result } = renderHook(
      () => useRoles({ page: 0, size: 10 }),
      { wrapper: createWrapper() },
    )
    expect(result.current.isLoading).toBe(true)
  })

  it('returns a PageResponse containing roles after a successful fetch', async () => {
    server.use(
      http.get(`${BASE}/roles`, () => HttpResponse.json(ok(rolesPage()))),
    )
    const { result } = renderHook(
      () => useRoles({ page: 0, size: 10 }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.content).toHaveLength(1)
    expect(result.current.data?.content[0].role_name).toBe('ADMIN')
  })

  it('returns isError true when the request fails', async () => {
    server.use(
      http.get(`${BASE}/roles`, () =>
        HttpResponse.json(
          { success: false, message: 'Forbidden', data: null, timestamp: '' },
          { status: 403 },
        ),
      ),
    )
    const { result } = renderHook(
      () => useRoles({ page: 0, size: 10 }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

// ---------------------------------------------------------------------------
// useAllRoles()
// ---------------------------------------------------------------------------

describe('useAllRoles()', () => {
  it('returns a flat RoleResponse[] after a successful fetch', async () => {
    const roles = [ROLE, { id: 2, role_name: 'MANAGER', permissions: [] }]
    server.use(
      http.get(`${BASE}/roles`, () =>
        HttpResponse.json(
          ok({ content: roles, page: 0, size: 1000, totalElements: 2, totalPages: 1 }),
        ),
      ),
    )
    const { result } = renderHook(() => useAllRoles(), { wrapper: createWrapper() })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    // useAllRoles returns the flat content array, not a PageResponse
    expect(Array.isArray(result.current.data)).toBe(true)
    expect(result.current.data).toHaveLength(2)
    expect(result.current.data?.[0].role_name).toBe('ADMIN')
  })

  it('returns isError true when the request fails', async () => {
    server.use(
      http.get(`${BASE}/roles`, () =>
        HttpResponse.json(
          { success: false, message: 'Server error', data: null, timestamp: '' },
          { status: 500 },
        ),
      ),
    )
    const { result } = renderHook(() => useAllRoles(), { wrapper: createWrapper() })
    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})
