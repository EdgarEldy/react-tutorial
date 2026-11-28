/**
 * Tests for src/features/users/api/users.service.ts
 *
 * WHY these tests?
 * Every users service function is an Axios wrapper around an authenticated
 * endpoint. These tests verify (a) the correct HTTP method and URL are used,
 * (b) pagination params are forwarded to the query string, (c) the ApiResponse
 * envelope is unwrapped, and (d) errors are propagated as AppError.
 *
 * MSW intercepts at the network level so the real Axios instance and its
 * interceptors run, exercising the full request pipeline without a backend.
 */

import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import {
  getUsers,
  getUser,
  updateUser,
  deleteUser,
  lockUser,
  unlockUser,
  updateUserRoles,
} from './users.service'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { UserResponse } from '../types'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Wrap a payload in the ApiResponse envelope the backend always returns. */
function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

/** Sample UserResponse. */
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

/** Build a minimal PageResponse wrapping a user list. */
function userPage(items: UserResponse[] = [USER]): PageResponse<UserResponse> {
  return {
    content: items,
    page: 0,
    size: 10,
    totalElements: items.length,
    totalPages: 1,
  }
}

// ---------------------------------------------------------------------------
// MSW
// ---------------------------------------------------------------------------

const BASE = '/api/v1'
const server = setupServer()

// MSW v3 renamed the option from onUnhandledRequest to onUnhandledFrame
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())

beforeEach(() => {
  // The api instance reads the token from localStorage; set a fake one
  localStorage.setItem('token', 'fake.jwt.token')
})

afterEach(() => {
  server.resetHandlers()
  localStorage.removeItem('token')
})

// ---------------------------------------------------------------------------
// getUsers()
// ---------------------------------------------------------------------------

describe('getUsers()', () => {
  it('calls GET /users and returns the unwrapped PageResponse', async () => {
    server.use(
      http.get(`${BASE}/users`, () => HttpResponse.json(ok(userPage()))),
    )
    const result = await getUsers({ page: 0, size: 10 })
    expect(result.content).toHaveLength(1)
    expect(result.content[0].username).toBe('alice')
  })

  it('forwards page, size and sort to the query string', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/users`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok(userPage()))
      }),
    )
    await getUsers({ page: 2, size: 5, sort: 'username,asc' })
    expect(capturedUrl).toContain('page=2')
    expect(capturedUrl).toContain('size=5')
    expect(capturedUrl).toContain('sort=username')
  })

  it('propagates an AppError on 403', async () => {
    server.use(
      http.get(`${BASE}/users`, () =>
        HttpResponse.json(
          { success: false, message: 'Forbidden', data: null, timestamp: '' },
          { status: 403 },
        ),
      ),
    )
    await expect(getUsers({ page: 0, size: 10 })).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    })
  })
})

// ---------------------------------------------------------------------------
// getUser()
// ---------------------------------------------------------------------------

describe('getUser()', () => {
  it('calls GET /users/{id} and returns the unwrapped UserResponse', async () => {
    server.use(
      http.get(`${BASE}/users/1`, () => HttpResponse.json(ok(USER))),
    )
    const result = await getUser(1)
    expect(result.id).toBe(1)
    expect(result.username).toBe('alice')
  })

  it('propagates an AppError on 404', async () => {
    server.use(
      http.get(`${BASE}/users/999`, () =>
        HttpResponse.json(
          { success: false, message: 'User not found', data: null, timestamp: '' },
          { status: 404 },
        ),
      ),
    )
    await expect(getUser(999)).rejects.toMatchObject({ kind: 'NOT_FOUND' })
  })
})

// ---------------------------------------------------------------------------
// updateUser()
// ---------------------------------------------------------------------------

describe('updateUser()', () => {
  it('calls PUT /users/{id} with the request body and returns the updated user', async () => {
    const updated = { ...USER, username: 'alice_new', email: 'new@example.com' }
    let capturedBody: unknown
    server.use(
      http.put(`${BASE}/users/1`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok(updated))
      }),
    )
    const result = await updateUser(1, { username: 'alice_new', email: 'new@example.com' })
    expect(capturedBody).toMatchObject({ username: 'alice_new', email: 'new@example.com' })
    expect(result.username).toBe('alice_new')
    expect(result.email).toBe('new@example.com')
  })

  it('propagates an AppError with kind BUSINESS_RULE on 422', async () => {
    server.use(
      http.put(`${BASE}/users/1`, () =>
        HttpResponse.json(
          { success: false, message: 'Username already in use', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    await expect(updateUser(1, { username: 'taken' })).rejects.toMatchObject({
      kind: 'BUSINESS_RULE',
      message: 'Username already in use',
    })
  })
})

// ---------------------------------------------------------------------------
// deleteUser()
// ---------------------------------------------------------------------------

describe('deleteUser()', () => {
  it('calls DELETE /users/{id} and resolves to undefined', async () => {
    server.use(
      http.delete(`${BASE}/users/1`, () => HttpResponse.json(ok(null))),
    )
    await expect(deleteUser(1)).resolves.toBeUndefined()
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
    await expect(deleteUser(999)).rejects.toMatchObject({ kind: 'NOT_FOUND' })
  })
})

// ---------------------------------------------------------------------------
// lockUser()
// ---------------------------------------------------------------------------

describe('lockUser()', () => {
  it('calls PATCH /users/{id}/lock and returns the updated user', async () => {
    const locked = { ...USER, account_locked: true }
    server.use(
      http.patch(`${BASE}/users/1/lock`, () => HttpResponse.json(ok(locked))),
    )
    const result = await lockUser(1)
    expect(result.account_locked).toBe(true)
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
    await expect(lockUser(1)).rejects.toMatchObject({
      kind: 'BUSINESS_RULE',
      message: 'Cannot lock your own account',
    })
  })
})

// ---------------------------------------------------------------------------
// unlockUser()
// ---------------------------------------------------------------------------

describe('unlockUser()', () => {
  it('calls PATCH /users/{id}/unlock and returns the updated user', async () => {
    const unlocked = { ...USER, account_locked: false }
    server.use(
      http.patch(`${BASE}/users/1/unlock`, () => HttpResponse.json(ok(unlocked))),
    )
    const result = await unlockUser(1)
    expect(result.account_locked).toBe(false)
  })

  it('propagates an AppError on 403', async () => {
    server.use(
      http.patch(`${BASE}/users/1/unlock`, () =>
        HttpResponse.json(
          { success: false, message: 'Forbidden', data: null, timestamp: '' },
          { status: 403 },
        ),
      ),
    )
    await expect(unlockUser(1)).rejects.toMatchObject({ kind: 'FORBIDDEN' })
  })
})

// ---------------------------------------------------------------------------
// updateUserRoles()
// ---------------------------------------------------------------------------

describe('updateUserRoles()', () => {
  it('calls PATCH /users/{id}/roles with the diff body and returns the updated user', async () => {
    const withRole = { ...USER, roles: [{ id: 2, role_name: 'MANAGER', permissions: [] }] }
    let capturedBody: unknown
    server.use(
      http.patch(`${BASE}/users/1/roles`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok(withRole))
      }),
    )
    const result = await updateUserRoles(1, { add: [2] })
    expect(capturedBody).toEqual({ add: [2] })
    expect(result.roles).toHaveLength(1)
    expect(result.roles[0].role_name).toBe('MANAGER')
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
    await expect(updateUserRoles(1, {})).rejects.toMatchObject({ kind: 'VALIDATION' })
  })
})
