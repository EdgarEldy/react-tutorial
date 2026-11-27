/**
 * Tests for src/features/users/api/useUsers.ts
 *
 * WHY these tests?
 * useUsers and useUser wrap TanStack Query's useQuery. These tests verify:
 * - isLoading is true while the request is in flight
 * - data is populated when the request succeeds
 * - isError is true when the request fails
 * - useUser is disabled (fetchStatus 'idle') when id is undefined
 *
 * renderHook from RTL lets us invoke hooks in isolation without rendering
 * a full component tree.
 */

import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import React from 'react'

import { useUsers, useUser } from './useUsers'
import type { ApiResponse, PageResponse } from '@/types/api'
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

function userPage(): PageResponse<UserResponse> {
  return { content: [USER], page: 0, size: 10, totalElements: 1, totalPages: 1 }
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
// QueryClient wrapper
// ---------------------------------------------------------------------------

/**
 * Create a fresh QueryClient wrapper for each renderHook call.
 * retry: false ensures failed queries surface immediately as errors,
 * without TanStack Query retrying them (which would slow down the tests).
 */
function createWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: qc }, children)
  }
}

// ---------------------------------------------------------------------------
// useUsers()
// ---------------------------------------------------------------------------

describe('useUsers()', () => {
  it('returns isLoading true before the request resolves', () => {
    // A never-resolving promise keeps the query in the pending state
    server.use(
      http.get(`${BASE}/users`, () => new Promise<never>(() => undefined)),
    )
    const { result } = renderHook(
      () => useUsers({ page: 0, size: 10 }),
      { wrapper: createWrapper() },
    )
    expect(result.current.isLoading).toBe(true)
  })

  it('returns data after a successful fetch', async () => {
    server.use(
      http.get(`${BASE}/users`, () => HttpResponse.json(ok(userPage()))),
    )
    const { result } = renderHook(
      () => useUsers({ page: 0, size: 10 }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.content).toHaveLength(1)
    expect(result.current.data?.content[0].username).toBe('alice')
  })

  it('returns isError true when the request fails', async () => {
    server.use(
      http.get(`${BASE}/users`, () =>
        HttpResponse.json(
          { success: false, message: 'Forbidden', data: null, timestamp: '' },
          { status: 403 },
        ),
      ),
    )
    const { result } = renderHook(
      () => useUsers({ page: 0, size: 10 }),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

// ---------------------------------------------------------------------------
// useUser()
// ---------------------------------------------------------------------------

describe('useUser()', () => {
  it('is disabled (fetchStatus idle) when id is undefined', () => {
    const { result } = renderHook(
      () => useUser(undefined),
      { wrapper: createWrapper() },
    )
    // TanStack Query sets fetchStatus to 'idle' when enabled: false
    expect(result.current.fetchStatus).toBe('idle')
    expect(result.current.isLoading).toBe(false)
  })

  it('fetches user data when id is provided', async () => {
    server.use(
      http.get(`${BASE}/users/1`, () => HttpResponse.json(ok(USER))),
    )
    const { result } = renderHook(
      () => useUser(1),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.id).toBe(1)
    expect(result.current.data?.username).toBe('alice')
  })

  it('returns isError true when the request fails', async () => {
    server.use(
      http.get(`${BASE}/users/999`, () =>
        HttpResponse.json(
          { success: false, message: 'Not found', data: null, timestamp: '' },
          { status: 404 },
        ),
      ),
    )
    const { result } = renderHook(
      () => useUser(999),
      { wrapper: createWrapper() },
    )
    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})
