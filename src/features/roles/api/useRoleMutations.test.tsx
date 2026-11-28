/**
 * Tests for src/features/roles/api/useRoleMutations.ts
 *
 * WHY these tests?
 * Each role mutation hook wraps useMutation. These tests verify (a) the
 * correct HTTP method and URL are called, (b) the service response is returned
 * to the caller, and (c) errors are propagated as AppError so the page can
 * display them inline (especially the 422 when deleting a role still in use).
 */

import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import React from 'react'

import {
  useCreateRole,
  useUpdateRole,
  useDeleteRole,
  useUpdateRolePermissions,
} from './useRoleMutations'
import type { ApiResponse, AppError, RoleResponse } from '@/types/api'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const ROLE: RoleResponse = { id: 1, role_name: 'ADMIN', permissions: [] }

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
// useCreateRole()
// ---------------------------------------------------------------------------

describe('useCreateRole()', () => {
  it('calls POST /roles and returns the created role', async () => {
    const created: RoleResponse = { id: 3, role_name: 'VIEWER', permissions: [] }
    server.use(
      http.post(`${BASE}/roles`, () => HttpResponse.json(ok(created))),
    )
    const { result } = renderHook(() => useCreateRole(), { wrapper: createWrapper() })
    act(() => { result.current.mutate({ role_name: 'VIEWER' }) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.role_name).toBe('VIEWER')
  })

  it('propagates an AppError with kind CONFLICT on 409', async () => {
    server.use(
      http.post(`${BASE}/roles`, () =>
        HttpResponse.json(
          { success: false, message: 'Role already exists', data: null, timestamp: '' },
          { status: 409 },
        ),
      ),
    )
    const { result } = renderHook(() => useCreateRole(), { wrapper: createWrapper() })
    act(() => { result.current.mutate({ role_name: 'ADMIN' }) })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect((result.current.error as unknown as AppError).kind).toBe('CONFLICT')
  })
})

// ---------------------------------------------------------------------------
// useUpdateRole()
// ---------------------------------------------------------------------------

describe('useUpdateRole()', () => {
  it('calls PUT /roles/{id} and returns the updated role', async () => {
    const updated: RoleResponse = { ...ROLE, role_name: 'SUPER_ADMIN' }
    server.use(
      http.put(`${BASE}/roles/1`, () => HttpResponse.json(ok(updated))),
    )
    const { result } = renderHook(() => useUpdateRole(), { wrapper: createWrapper() })
    act(() => { result.current.mutate({ id: 1, body: { role_name: 'SUPER_ADMIN' } }) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.role_name).toBe('SUPER_ADMIN')
  })

  it('propagates an AppError with kind BUSINESS_RULE on 422', async () => {
    server.use(
      http.put(`${BASE}/roles/1`, () =>
        HttpResponse.json(
          { success: false, message: 'Role name is reserved', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    const { result } = renderHook(() => useUpdateRole(), { wrapper: createWrapper() })
    act(() => { result.current.mutate({ id: 1, body: { role_name: 'SYSTEM' } }) })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect((result.current.error as unknown as AppError).kind).toBe('BUSINESS_RULE')
  })
})

// ---------------------------------------------------------------------------
// useDeleteRole()
// ---------------------------------------------------------------------------

describe('useDeleteRole()', () => {
  it('calls DELETE /roles/{id} and resolves successfully', async () => {
    server.use(
      http.delete(`${BASE}/roles/1`, () => HttpResponse.json(ok(null))),
    )
    const { result } = renderHook(() => useDeleteRole(), { wrapper: createWrapper() })
    act(() => { result.current.mutate(1) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('propagates an AppError with kind BUSINESS_RULE on 422', async () => {
    server.use(
      http.delete(`${BASE}/roles/1`, () =>
        HttpResponse.json(
          { success: false, message: 'Role is assigned to users', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    const { result } = renderHook(() => useDeleteRole(), { wrapper: createWrapper() })
    act(() => { result.current.mutate(1) })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect((result.current.error as unknown as AppError).kind).toBe('BUSINESS_RULE')
    expect((result.current.error as unknown as AppError).message).toBe('Role is assigned to users')
  })
})

// ---------------------------------------------------------------------------
// useUpdateRolePermissions()
// ---------------------------------------------------------------------------

describe('useUpdateRolePermissions()', () => {
  it('calls PATCH /roles/{id}/permissions and returns the updated role', async () => {
    const withPerm: RoleResponse = {
      id: 1,
      role_name: 'ADMIN',
      permissions: [{ id: 5, resource: 'PRODUCT', action: 'READ' }],
    }
    server.use(
      http.patch(`${BASE}/roles/1/permissions`, () => HttpResponse.json(ok(withPerm))),
    )
    const { result } = renderHook(() => useUpdateRolePermissions(), { wrapper: createWrapper() })
    act(() => { result.current.mutate({ roleId: 1, body: { add: [5] } }) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.permissions).toHaveLength(1)
    expect(result.current.data?.permissions[0].resource).toBe('PRODUCT')
  })

  it('propagates an AppError with kind VALIDATION on 400', async () => {
    server.use(
      http.patch(`${BASE}/roles/1/permissions`, () =>
        HttpResponse.json(
          { success: false, message: 'Validation failed', data: null, timestamp: '' },
          { status: 400 },
        ),
      ),
    )
    const { result } = renderHook(() => useUpdateRolePermissions(), { wrapper: createWrapper() })
    act(() => { result.current.mutate({ roleId: 1, body: {} }) })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect((result.current.error as unknown as AppError).kind).toBe('VALIDATION')
  })
})
