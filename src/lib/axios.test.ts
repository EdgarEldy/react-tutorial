/**
 * Tests that pin the interceptor contract: 401 via api clears the session and
 * redirects to /login, publicApi never redirects, every error status maps to
 * the correct AppError kind. MSW intercepts at the network level so the real
 * Axios instances and their interceptors are exercised without a backend.
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'
import { api, publicApi } from './axios'

// vi.hoisted ensures mockClearToken is available inside the vi.mock factory.
const mockClearToken = vi.hoisted(() => vi.fn())

/**
 * Mock the auth store so clearToken() calls can be observed without touching localStorage.
 */
vi.mock('@/stores/auth.store', () => ({
  useAuthStore: {
    getState: () => ({ clearToken: mockClearToken }),
  },
}))

// jsdom does not allow href assignment, so window.location is replaced with a plain writable object.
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

// Each test registers its own handler via server.use(); resetHandlers() cleans up after each test.
const server = setupServer()

// MSW v3 renamed the option from onUnhandledRequest to onUnhandledFrame
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())

afterEach(() => {
  server.resetHandlers()
  mockClearToken.mockClear()
  mockLocation.href = ''
  mockLocation.pathname = '/products'
  mockLocation.search = ''
})

/**
 * Builds a minimal API error envelope; the mapper reads the outer 'message' field.
 *
 * @param message - User-facing error string placed in ApiResponse.message
 * @returns Minimal ApiResponse-shaped object with success: false
 */
function errorEnvelope(message: string) {
  return { success: false, message, data: null, timestamp: '' }
}

// Case 1: 401 on a protected endpoint via api clears the session and redirects to /login.
describe('api interceptor on 401 from a protected endpoint', () => {
  it('calls clearToken and redirects to /login with returnUrl', async () => {
    // Wildcard origin prefix matches the full URL Axios constructs in jsdom.
    server.use(
      http.get('*/api/v1/products', () =>
        HttpResponse.json(errorEnvelope('Unauthorized'), { status: 401 }),
      ),
    )

    await expect(api.get('/products')).rejects.toMatchObject({
      kind: 'UNAUTHENTICATED',
      status: 401,
    })

    expect(mockClearToken).toHaveBeenCalledOnce()
    // The redirect must carry returnUrl so the login page can send the user back.
    expect(mockLocation.href).toMatch(/^\/login\?returnUrl=/)
  })
})

// Case 2: 401 from POST /auth/login must not redirect; publicApi has no session-clear logic.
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

    expect(mockClearToken).not.toHaveBeenCalled()
    expect(mockLocation.href).toBe('')
  })
})

// Case 3: 403 via api rejects with FORBIDDEN and does not redirect.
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

// Case 4: 404 via api rejects with NOT_FOUND.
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

// Case 5: 500 via api rejects with SERVER.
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

// Case 6: network error (HttpResponse.error()) rejects with NETWORK and status 0.
describe('api interceptor on a network error', () => {
  it('rejects with kind NETWORK and status 0 when the server is unreachable', async () => {
    server.use(
      // HttpResponse.error() produces no response object, mapping to kind NETWORK.
      http.get('*/api/v1/products', () => HttpResponse.error()),
    )

    await expect(api.get('/products')).rejects.toMatchObject({
      kind: 'NETWORK',
      status: 0,
    })
  })
})

// Case 7: publicApi on any 401 rejects with UNAUTHENTICATED without redirecting.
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
