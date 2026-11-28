/**
 * Tests for src/features/permissions/api/usePermissionMutations.ts
 *
 * WHY these tests?
 * useCreatePermission and useDeletePermission wrap useMutation. These tests
 * verify (a) the correct HTTP method and URL are called, (b) the service
 * response is returned to the caller, and (c) errors are propagated as
 * AppError -- especially the 422 when deleting a permission still assigned
 * to a role.
 */

import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import React from 'react'

import { useCreatePermission, useDeletePermission } from './usePermissionMutations'
import type { ApiResponse, AppError, PermissionResponse } from '@/types/api'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const PERM: PermissionResponse = { id: 1, resource: 'PRODUCT', action: 'READ' }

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
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: qc }, children)
  }
}

// ---------------------------------------------------------------------------
// useCreatePermission()
// ---------------------------------------------------------------------------

describe('useCreatePermission()', () => {
  it('calls POST /permissions and returns the created permission', async () => {
    server.use(
      http.post(`${BASE}/permissions`, () => HttpResponse.json(ok(PERM))),
    )
    const { result } = renderHook(() => useCreatePermission(), { wrapper: createWrapper() })
    act(() => { result.current.mutate({ resource: 'PRODUCT', action: 'READ' }) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.resource).toBe('PRODUCT')
    expect(result.current.data?.action).toBe('READ')
  })

  it('propagates an AppError with kind CONFLICT on 409', async () => {
    server.use(
      http.post(`${BASE}/permissions`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Permission already exists',
            data: null,
            timestamp: '',
          },
          { status: 409 },
        ),
      ),
    )
    const { result } = renderHook(() => useCreatePermission(), { wrapper: createWrapper() })
    act(() => { result.current.mutate({ resource: 'PRODUCT', action: 'READ' }) })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect((result.current.error as unknown as AppError).kind).toBe('CONFLICT')
  })
})

// ---------------------------------------------------------------------------
// useDeletePermission()
// ---------------------------------------------------------------------------

describe('useDeletePermission()', () => {
  it('calls DELETE /permissions/{id} and resolves successfully', async () => {
    server.use(
      http.delete(`${BASE}/permissions/1`, () => HttpResponse.json(ok(null))),
    )
    const { result } = renderHook(() => useDeletePermission(), { wrapper: createWrapper() })
    act(() => { result.current.mutate(1) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('propagates an AppError with kind BUSINESS_RULE on 422', async () => {
    server.use(
      http.delete(`${BASE}/permissions/1`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Permission is assigned to roles',
            data: null,
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )
    const { result } = renderHook(() => useDeletePermission(), { wrapper: createWrapper() })
    act(() => { result.current.mutate(1) })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect((result.current.error as unknown as AppError).kind).toBe('BUSINESS_RULE')
    expect((result.current.error as unknown as AppError).message).toBe('Permission is assigned to roles')
  })
})
