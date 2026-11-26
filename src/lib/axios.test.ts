/**
 * Tests for src/lib/axios.ts
 *
 * WHY these tests?
 * The Axios interceptors are the first and last gate for all HTTP traffic in
 * the application. The request interceptor injects the JWT; the response
 * interceptor normalises errors to AppError and handles 401 by clearing the
 * session and redirecting to /login. These tests pin that behavior and guard
 * against regressions when the interceptor logic changes.
 *
 * MSW (Mock Service Worker) is used in Node mode to intercept HTTP at the
 * network level, so the real Axios instances and their interceptors are
 * exercised without a running backend. This is exactly the right level of
 * integration testing for a transport boundary.
 *
 * The api instance and publicApi instance behave differently on a 401:
 *   api      -> clear session, redirect to /login (used by all protected calls)
 *   publicApi -> just reject with AppError (used by auth endpoints like login)
 * Testing both instances documents this contract and prevents the wrong
 * instance from being used by mistake.
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import { api, publicApi } from './axios'

// ---------------------------------------------------------------------------
// Hoist the mock before any module imports are resolved.
// vi.hoisted ensures the returned value is available inside the vi.mock factory
// even though both calls are hoisted to the top of the compiled module.
// ---------------------------------------------------------------------------

const mockClearToken = vi.hoisted(() => vi.fn())

/**
 * Mock the Zustand auth store so the interceptor's clearToken() call can be
 * observed in tests without touching localStorage or the real store state.
 * The mock matches the shape that the api interceptor expects: an object
 * with a getState() method that returns { clearToken }.
 */
vi.mock('@/stores/auth.store', () => ({
  useAuthStore: {
    getState: () => ({ clearToken: mockClearToken }),
  },
}))

// ---------------------------------------------------------------------------
// window.location mock
//
// jsdom does not allow direct assignment to window.location.href, so we
// replace the whole object with a plain writable one. The interceptor assigns
// to window.location.href when redirecting; reading that value back lets us
// assert that the redirect happened and carried the right returnUrl.
// ---------------------------------------------------------------------------

const mockLocation = {
  href: '',
  pathname: '/products',
  search: '',
}

Object.defineProperty(window, 'location', {
  writable: true,
  configurable: true,
  value: mockLocation,
})

// ---------------------------------------------------------------------------
// MSW server setup
//
// setupServer() with no base handlers starts an empty server. Each test
// registers its own handler via server.use(), which is removed by
// resetHandlers() in afterEach. onUnhandledRequest: 'error' catches any
// request that slips through without a matching handler -- a fast signal that
// a URL pattern is wrong.
// ---------------------------------------------------------------------------

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())

afterEach(() => {
  server.resetHandlers()
  mockClearToken.mockClear()
  // Reset location to the same state as the initial mockLocation.
  mockLocation.href = ''
  mockLocation.pathname = '/products'
  mockLocation.search = ''
})

// ---------------------------------------------------------------------------
// Helper: build a minimal API error envelope matching ApiResponse<null>.
// The mapper reads the outer 'message' field, so it must be present for
// tests that verify the mapped message.
// ---------------------------------------------------------------------------

function errorEnvelope(message: string) {
  return { success: false, message, data: null, timestamp: '' }
}

// ---------------------------------------------------------------------------
// Case 1: 401 on a protected endpoint via api
// Expected: clearToken() called and window.location.href set to /login with returnUrl
// ---------------------------------------------------------------------------

describe('api interceptor on 401 from a protected endpoint', () => {
  it('calls clearToken and redirects to /login with returnUrl', async () => {
    // The wildcard origin prefix matches the full URL that Axios constructs in
    // jsdom: http://localhost/api/v1/products.
    server.use(
      http.get('*/api/v1/products', () =>
        HttpResponse.json(errorEnvelope('Unauthorized'), { status: 401 }),
      ),
    )

    // The interceptor re-throws an AppError, so the promise rejects.
    await expect(api.get('/products')).rejects.toMatchObject({
      kind: 'UNAUTHENTICATED',
      status: 401,
    })

    expect(mockClearToken).toHaveBeenCalledOnce()
    // The redirect URL must carry a returnUrl parameter so the login page can
    // send the user back to their original destination after authentication.
    expect(mockLocation.href).toMatch(/^\/login\?returnUrl=/)
  })
})

// ---------------------------------------------------------------------------
// Case 2: 401 from POST /api/v1/auth/login must NOT redirect.
//
// The API contract says a 401 from the login endpoint means wrong credentials
// and must be shown inline on the form. The enforcement mechanism is using
// publicApi (not api) for all auth endpoints. publicApi has the same error
// normalisation interceptor but no session-clear or redirect logic.
// ---------------------------------------------------------------------------

describe('publicApi interceptor on 401 from POST /auth/login', () => {
  it('rejects with UNAUTHENTICATED without calling clearToken or redirecting', async () => {
    server.use(
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json(errorEnvelope('Bad credentials'), { status: 401 }),
      ),
    )

    await expect(publicApi.post('/auth/login', {})).rejects.toMatchObject({
      kind: 'UNAUTHENTICATED',
      status: 401,
    })

    // publicApi must not touch the session or navigate away.
    expect(mockClearToken).not.toHaveBeenCalled()
    expect(mockLocation.href).toBe('')
  })
})

// ---------------------------------------------------------------------------
// Case 3: 403 FORBIDDEN via api
// Expected: AppError kind FORBIDDEN, no session clear, no redirect
// ---------------------------------------------------------------------------

describe('api interceptor on 403 FORBIDDEN', () => {
  it('rejects with kind FORBIDDEN and does not redirect', async () => {
    server.use(
      http.get('*/api/v1/products', () =>
        HttpResponse.json(errorEnvelope('Forbidden'), { status: 403 }),
      ),
    )

    await expect(api.get('/products')).rejects.toMatchObject({
      kind: 'FORBIDDEN',
      status: 403,
    })

    expect(mockClearToken).not.toHaveBeenCalled()
    expect(mockLocation.href).toBe('')
  })
})

// ---------------------------------------------------------------------------
// Case 4: 404 NOT_FOUND via api
// Expected: AppError kind NOT_FOUND
// ---------------------------------------------------------------------------

describe('api interceptor on 404 NOT_FOUND', () => {
  it('rejects with kind NOT_FOUND', async () => {
    server.use(
      http.get('*/api/v1/products/999', () =>
        HttpResponse.json(errorEnvelope('Product not found'), { status: 404 }),
      ),
    )

    await expect(api.get('/products/999')).rejects.toMatchObject({
      kind: 'NOT_FOUND',
      status: 404,
    })
  })
})

// ---------------------------------------------------------------------------
// Case 5: 500 SERVER via api
// Expected: AppError kind SERVER
// ---------------------------------------------------------------------------

describe('api interceptor on 500 SERVER error', () => {
  it('rejects with kind SERVER', async () => {
    server.use(
      http.get('*/api/v1/products', () =>
        HttpResponse.json(errorEnvelope('Internal server error'), { status: 500 }),
      ),
    )

    await expect(api.get('/products')).rejects.toMatchObject({
      kind: 'SERVER',
      status: 500,
    })
  })
})

// ---------------------------------------------------------------------------
// Case 6: Network error (request never reaches the server)
// HttpResponse.error() makes MSW simulate a network-level failure (status 0).
// Expected: AppError kind NETWORK, status 0
// ---------------------------------------------------------------------------

describe('api interceptor on a network error', () => {
  it('rejects with kind NETWORK and status 0 when the server is unreachable', async () => {
    server.use(
      // HttpResponse.error() simulates a network-level failure with no HTTP
      // response object, which is what happens when DNS fails or the server
      // is down. The mapper converts this to kind NETWORK.
      http.get('*/api/v1/products', () => HttpResponse.error()),
    )

    await expect(api.get('/products')).rejects.toMatchObject({
      kind: 'NETWORK',
      status: 0,
    })
  })
})

// ---------------------------------------------------------------------------
// Case 7: 401 via publicApi on a non-login endpoint
// Confirms publicApi has no auth interceptor regardless of the endpoint used.
// Expected: AppError kind UNAUTHENTICATED, no redirect, no clearToken
// ---------------------------------------------------------------------------

describe('publicApi interceptor on 401 for any endpoint', () => {
  it('rejects with UNAUTHENTICATED without redirecting', async () => {
    server.use(
      http.post('*/api/v1/auth/register', () =>
        HttpResponse.json(errorEnvelope('Unauthorized'), { status: 401 }),
      ),
    )

    await expect(publicApi.post('/auth/register', {})).rejects.toMatchObject({
      kind: 'UNAUTHENTICATED',
      status: 401,
    })

    expect(mockClearToken).not.toHaveBeenCalled()
    expect(mockLocation.href).toBe('')
  })
})
