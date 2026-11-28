/**
 * Tests for src/features/users/api/useUserMutations.ts
 *
 * WHY these tests?
 * Each mutation hook wraps useMutation. These tests verify (a) the correct
 * HTTP method and URL are called, (b) the service response is returned to
 * the caller, and (c) errors are propagated as AppError so the page can
 * display them inline.
 *
 * Cache invalidation on success is exercised indirectly by verifying that
 * isSuccess becomes true after the mutation resolves.
 */

import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import React from 'react'

import {
  useUpdateUser,
  useDeleteUser,
  useLockUser,
  useUnlockUser,
  useUpdateUserRoles,
} from './useUserMutations'
import type { ApiResponse, AppError } from '@/types/api'
import type { UserResponse } from '../types'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const USER: UserResponse = {
  id: 1,
  first_name: 'Alice',
  last_name: 'Smith',
  username: 'alice',
  email: 'alice@example.com',
  enabled: true,
  account_locked: false,
  roles: [],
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
// useUpdateUser()
// ---------------------------------------------------------------------------

describe('useUpdateUser()', () => {
  it('calls PUT /users/{id} and returns the updated user', async () => {
    const updated = { ...USER, username: 'alice_new' }
    server.use(
      http.put(`${BASE}/users/1`, () => HttpResponse.json(ok(updated))),
    )
    const { result } = renderHook(() => useUpdateUser(), { wrapper: createWrapper() })
    act(() => { result.current.mutate({ id: 1, body: { username: 'alice_new' } }) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.username).toBe('alice_new')
  })

  it('propagates an AppError with kind BUSINESS_RULE on 422', async () => {
    server.use(
      http.put(`${BASE}/users/1`, () =>
        HttpResponse.json(
          { success: false, message: 'Email already in use', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    const { result } = renderHook(() => useUpdateUser(), { wrapper: createWrapper() })
    act(() => { result.current.mutate({ id: 1, body: { email: 'taken@example.com' } }) })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect((result.current.error as unknown as AppError).kind).toBe('BUSINESS_RULE')
  })
})

// ---------------------------------------------------------------------------
// useDeleteUser()
// ---------------------------------------------------------------------------

describe('useDeleteUser()', () => {
  it('calls DELETE /users/{id} and resolves successfully', async () => {
    server.use(
      http.delete(`${BASE}/users/1`, () => HttpResponse.json(ok(null))),
    )
    const { result } = renderHook(() => useDeleteUser(), { wrapper: createWrapper() })
    act(() => { result.current.mutate(1) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('propagates an AppError on 404', async () => {
    server.use(
      http.delete(`${BASE}/users/999`, () =>
        HttpResponse.json(
          { success: false, message: 'User not found', data: null, timestamp: '' },
          { status: 404 },
        ),
      ),
    )
    const { result } = renderHook(() => useDeleteUser(), { wrapper: createWrapper() })
    act(() => { result.current.mutate(999) })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect((result.current.error as unknown as AppError).kind).toBe('NOT_FOUND')
  })
})

// ---------------------------------------------------------------------------
// useLockUser()
// ---------------------------------------------------------------------------

describe('useLockUser()', () => {
  it('calls PATCH /users/{id}/lock and returns the updated user', async () => {
    const locked = { ...USER, account_locked: true }
    server.use(
      http.patch(`${BASE}/users/1/lock`, () => HttpResponse.json(ok(locked))),
    )
    const { result } = renderHook(() => useLockUser(), { wrapper: createWrapper() })
    act(() => { result.current.mutate(1) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.account_locked).toBe(true)
  })

  it('propagates an AppError with kind BUSINESS_RULE on 422', async () => {
    server.use(
      http.patch(`${BASE}/users/1/lock`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Cannot lock your own account',
            data: null,
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )
    const { result } = renderHook(() => useLockUser(), { wrapper: createWrapper() })
    act(() => { result.current.mutate(1) })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect((result.current.error as unknown as AppError).kind).toBe('BUSINESS_RULE')
    expect((result.current.error as unknown as AppError).message).toBe('Cannot lock your own account')
  })
})

// ---------------------------------------------------------------------------
// useUnlockUser()
// ---------------------------------------------------------------------------

describe('useUnlockUser()', () => {
  it('calls PATCH /users/{id}/unlock and returns the updated user', async () => {
    const unlocked = { ...USER, account_locked: false }
    server.use(
      http.patch(`${BASE}/users/1/unlock`, () => HttpResponse.json(ok(unlocked))),
    )
    const { result } = renderHook(() => useUnlockUser(), { wrapper: createWrapper() })
    act(() => { result.current.mutate(1) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.account_locked).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// useUpdateUserRoles()
// ---------------------------------------------------------------------------

describe('useUpdateUserRoles()', () => {
  it('calls PATCH /users/{id}/roles with the diff body and returns the updated user', async () => {
    const withRole = { ...USER, roles: [{ id: 2, role_name: 'MANAGER', permissions: [] }] }
    let capturedBody: unknown
    server.use(
      http.patch(`${BASE}/users/1/roles`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok(withRole))
      }),
    )
    const { result } = renderHook(() => useUpdateUserRoles(), { wrapper: createWrapper() })
    act(() => { result.current.mutate({ id: 1, body: { add: [2] } }) })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(capturedBody).toEqual({ add: [2] })
    expect(result.current.data?.roles).toHaveLength(1)
  })

  it('propagates an AppError with kind VALIDATION on 400', async () => {
    server.use(
      http.patch(`${BASE}/users/1/roles`, () =>
        HttpResponse.json(
          { success: false, message: 'Validation failed', data: null, timestamp: '' },
          { status: 400 },
        ),
      ),
    )
    const { result } = renderHook(() => useUpdateUserRoles(), { wrapper: createWrapper() })
    act(() => { result.current.mutate({ id: 1, body: {} }) })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect((result.current.error as unknown as AppError).kind).toBe('VALIDATION')
  })
})
