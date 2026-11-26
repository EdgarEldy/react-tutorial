/**
 * Tests for src/features/auth/api/auth.service.ts
 *
 * WHY these tests?
 * The auth service is the boundary between the UI and the network. These tests
 * verify: (a) the correct HTTP method and URL are used for each endpoint,
 * (b) the ApiResponse envelope is unwrapped before returning to the caller, and
 * (c) errors are propagated as AppError (via the Axios interceptors).
 *
 * MSW intercepts at the network level so the real Axios instances and their
 * interceptors run, exercising the full request pipeline without a backend.
 */

import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import {
  login,
  register,
  activateAccount,
  forgotPassword,
  resetPassword,
  getCurrentUser,
} from './auth.service'
import type { ApiResponse } from '@/types/api'
import type { AuthResponse, UserResponse } from '../types'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Wrap a payload in the ApiResponse envelope the backend always returns. */
function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

/** Sample AuthResponse payload. */
const AUTH_RESPONSE: AuthResponse = {
  access_token: 'access.token.value',
  token_type: 'Bearer',
  refresh_token: 'refresh.token.value',
  expires_in: 3600,
}

/** Sample UserResponse payload. */
const USER_RESPONSE: UserResponse = {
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
// MSW server setup
// ---------------------------------------------------------------------------

const BASE = '/api/v1'

const server = setupServer()

// MSW v3 renamed the option from onUnhandledRequest to onUnhandledFrame
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())

// ---------------------------------------------------------------------------
// login()
// ---------------------------------------------------------------------------

describe('login()', () => {
  it('calls POST /auth/login and returns the unwrapped AuthResponse', async () => {
    server.use(
      http.post(`${BASE}/auth/login`, () => HttpResponse.json(ok(AUTH_RESPONSE))),
    )
    const result = await login({ email: 'alice@example.com', password: 'secret' })
    expect(result.access_token).toBe('access.token.value')
    expect(result.refresh_token).toBe('refresh.token.value')
  })

  it('propagates an AppError when the backend returns 401', async () => {
    server.use(
      http.post(`${BASE}/auth/login`, () =>
        HttpResponse.json(
          { success: false, message: 'Invalid credentials', data: null, timestamp: '' },
          { status: 401 },
        ),
      ),
    )
    // The publicApi interceptor maps 401 -> AppError with kind UNAUTHENTICATED
    await expect(login({ email: 'x@x.com', password: 'wrong' })).rejects.toMatchObject({
      kind: 'UNAUTHENTICATED',
    })
  })
})

// ---------------------------------------------------------------------------
// register()
// ---------------------------------------------------------------------------

describe('register()', () => {
  it('calls POST /auth/register and returns the unwrapped UserResponse', async () => {
    server.use(
      http.post(`${BASE}/auth/register`, () => HttpResponse.json(ok(USER_RESPONSE))),
    )
    const result = await register({
      first_name: 'Alice',
      last_name: 'Smith',
      username: 'alice',
      email: 'alice@example.com',
      password: 'password123',
      confirm_password: 'password123',
    })
    expect(result.username).toBe('alice')
    expect(result.enabled).toBe(true)
  })

  it('propagates an AppError when the backend returns 422', async () => {
    server.use(
      http.post(`${BASE}/auth/register`, () =>
        HttpResponse.json(
          { success: false, message: 'Username taken', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    await expect(
      register({
        first_name: 'Alice',
        last_name: 'Smith',
        username: 'taken',
        email: 'alice@example.com',
        password: 'password123',
        confirm_password: 'password123',
      }),
    ).rejects.toMatchObject({ kind: 'BUSINESS_RULE' })
  })
})

// ---------------------------------------------------------------------------
// activateAccount()
// ---------------------------------------------------------------------------

describe('activateAccount()', () => {
  it('calls POST /auth/activate-account and returns the UserResponse', async () => {
    server.use(
      http.post(`${BASE}/auth/activate-account`, () => HttpResponse.json(ok(USER_RESPONSE))),
    )
    const result = await activateAccount({ email: 'alice@example.com', activation_code: '123456' })
    expect(result.email).toBe('alice@example.com')
  })

  it('propagates an AppError when the backend returns 400', async () => {
    server.use(
      http.post(`${BASE}/auth/activate-account`, () =>
        HttpResponse.json(
          { success: false, message: 'Invalid or expired code', data: null, timestamp: '' },
          { status: 400 },
        ),
      ),
    )
    await expect(
      activateAccount({ email: 'alice@example.com', activation_code: '999999' }),
    ).rejects.toMatchObject({ kind: 'VALIDATION' })
  })
})

// ---------------------------------------------------------------------------
// forgotPassword()
// ---------------------------------------------------------------------------

describe('forgotPassword()', () => {
  it('calls POST /auth/forgot-password and resolves without error', async () => {
    server.use(
      http.post(`${BASE}/auth/forgot-password`, () =>
        HttpResponse.json(ok(null)),
      ),
    )
    // Should not throw
    await expect(forgotPassword({ email: 'alice@example.com' })).resolves.toBeUndefined()
  })
})

// ---------------------------------------------------------------------------
// resetPassword()
// ---------------------------------------------------------------------------

describe('resetPassword()', () => {
  it('calls POST /auth/reset-password with the token as a query param', async () => {
    let capturedUrl = ''
    server.use(
      http.post(`${BASE}/auth/reset-password`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok(null))
      }),
    )
    await resetPassword('reset-token-abc', {
      new_password: 'newpassword1',
      confirm_password: 'newpassword1',
    })
    expect(capturedUrl).toContain('token=reset-token-abc')
  })

  it('propagates an AppError when the backend returns 400', async () => {
    server.use(
      http.post(`${BASE}/auth/reset-password`, () =>
        HttpResponse.json(
          { success: false, message: 'Token expired', data: null, timestamp: '' },
          { status: 400 },
        ),
      ),
    )
    await expect(
      resetPassword('expired-token', { new_password: 'x', confirm_password: 'x' }),
    ).rejects.toMatchObject({ kind: 'VALIDATION' })
  })
})

// ---------------------------------------------------------------------------
// getCurrentUser()
// ---------------------------------------------------------------------------

describe('getCurrentUser()', () => {
  it('calls GET /auth/me and returns the unwrapped UserResponse', async () => {
    // The api instance reads the token from localStorage; set a fake one.
    localStorage.setItem('token', 'fake.jwt.token')
    server.use(
      http.get(`${BASE}/auth/me`, () => HttpResponse.json(ok(USER_RESPONSE))),
    )
    const result = await getCurrentUser()
    expect(result.id).toBe(1)
    expect(result.username).toBe('alice')
    localStorage.removeItem('token')
  })
})
