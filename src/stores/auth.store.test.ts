/**
 * Tests for src/stores/auth.store.ts
 *
 * WHY these tests?
 * The auth store is the single source of truth for the entire session. If
 * setToken() fails to decode claims, or clearToken() fails to wipe state,
 * every RBAC check in the application is wrong. These tests verify each
 * action in isolation using a real JWT and simple localStorage mocks.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useAuthStore } from './auth.store'
import type { CurrentUser } from './auth.store'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Build a base64url-encoded segment from an object.
 * Matches the encoding produced by the Spring Boot backend.
 */
function b64url(obj: object): string {
  return btoa(JSON.stringify(obj))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '')
}

/**
 * Build a minimal but structurally valid JWT whose payload contains the given claims.
 *
 * @param claims - Partial JWT payload; exp defaults to 1 hour from now.
 * @returns Three-segment JWT string
 */
function makeToken(claims: {
  sub?: string
  roles?: string[]
  permissions?: string[]
  exp?: number
  jti?: string
}): string {
  const payload = {
    sub: claims.sub ?? 'testuser',
    roles: claims.roles ?? [],
    permissions: claims.permissions ?? [],
    exp: claims.exp ?? Math.floor(Date.now() / 1000) + 3600,
    jti: claims.jti ?? 'test-jti',
  }
  const header = b64url({ alg: 'HS256', typ: 'JWT' })
  const body = b64url(payload)
  return `${header}.${body}.fakesig`
}

/** Sample user profile for setCurrentUser tests. */
const SAMPLE_USER: CurrentUser = {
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
// Reset store between tests
// WHY? Zustand stores are singletons. Without resetting, one test's state
// leaks into the next and makes tests order-dependent.
// ---------------------------------------------------------------------------
beforeEach(() => {
  useAuthStore.getState().clearToken()
  localStorage.clear()
  vi.clearAllMocks()
})

// ---------------------------------------------------------------------------
// setToken
// ---------------------------------------------------------------------------

describe('setToken', () => {
  it('sets isAuthenticated to true', () => {
    const token = makeToken({ roles: [] })
    useAuthStore.getState().setToken(token)
    expect(useAuthStore.getState().isAuthenticated).toBe(true)
  })

  it('stores the raw token in state', () => {
    const token = makeToken({})
    useAuthStore.getState().setToken(token)
    expect(useAuthStore.getState().token).toBe(token)
  })

  it('persists the token in localStorage', () => {
    const token = makeToken({})
    useAuthStore.getState().setToken(token)
    expect(localStorage.getItem('token')).toBe(token)
  })

  it('populates roles from JWT claims', () => {
    const token = makeToken({ roles: ['ADMIN', 'USER'] })
    useAuthStore.getState().setToken(token)
    expect(useAuthStore.getState().roles).toEqual(['ADMIN', 'USER'])
  })

  it('populates permissions from JWT claims', () => {
    const token = makeToken({ permissions: ['PRODUCT:READ', 'PRODUCT:WRITE'] })
    useAuthStore.getState().setToken(token)
    expect(useAuthStore.getState().permissions).toEqual(['PRODUCT:READ', 'PRODUCT:WRITE'])
  })

  it('sets isAdmin to true when roles contains ADMIN', () => {
    const token = makeToken({ roles: ['ADMIN'] })
    useAuthStore.getState().setToken(token)
    expect(useAuthStore.getState().isAdmin).toBe(true)
  })

  it('sets isAdmin to false when roles does not contain ADMIN', () => {
    const token = makeToken({ roles: ['USER'] })
    useAuthStore.getState().setToken(token)
    expect(useAuthStore.getState().isAdmin).toBe(false)
  })

  it('populates claims with the decoded JWT payload', () => {
    const token = makeToken({ sub: 'alice' })
    useAuthStore.getState().setToken(token)
    expect(useAuthStore.getState().claims?.sub).toBe('alice')
  })

  it('handles an empty roles array gracefully', () => {
    const token = makeToken({ roles: [] })
    useAuthStore.getState().setToken(token)
    expect(useAuthStore.getState().roles).toEqual([])
    expect(useAuthStore.getState().isAdmin).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// clearToken
// ---------------------------------------------------------------------------

describe('clearToken', () => {
  it('sets isAuthenticated to false', () => {
    useAuthStore.getState().setToken(makeToken({}))
    useAuthStore.getState().clearToken()
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
  })

  it('sets token to null', () => {
    useAuthStore.getState().setToken(makeToken({}))
    useAuthStore.getState().clearToken()
    expect(useAuthStore.getState().token).toBeNull()
  })

  it('removes the token from localStorage', () => {
    useAuthStore.getState().setToken(makeToken({}))
    useAuthStore.getState().clearToken()
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('clears roles to an empty array', () => {
    useAuthStore.getState().setToken(makeToken({ roles: ['ADMIN'] }))
    useAuthStore.getState().clearToken()
    expect(useAuthStore.getState().roles).toEqual([])
  })

  it('clears permissions to an empty array', () => {
    useAuthStore.getState().setToken(makeToken({ permissions: ['PRODUCT:READ'] }))
    useAuthStore.getState().clearToken()
    expect(useAuthStore.getState().permissions).toEqual([])
  })

  it('sets isAdmin to false', () => {
    useAuthStore.getState().setToken(makeToken({ roles: ['ADMIN'] }))
    useAuthStore.getState().clearToken()
    expect(useAuthStore.getState().isAdmin).toBe(false)
  })

  it('sets claims to null', () => {
    useAuthStore.getState().setToken(makeToken({}))
    useAuthStore.getState().clearToken()
    expect(useAuthStore.getState().claims).toBeNull()
  })

  it('sets currentUser to null', () => {
    useAuthStore.getState().setToken(makeToken({}))
    useAuthStore.getState().setCurrentUser(SAMPLE_USER)
    useAuthStore.getState().clearToken()
    expect(useAuthStore.getState().currentUser).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// setCurrentUser
// ---------------------------------------------------------------------------

describe('setCurrentUser', () => {
  it('stores the user in state', () => {
    useAuthStore.getState().setCurrentUser(SAMPLE_USER)
    expect(useAuthStore.getState().currentUser).toEqual(SAMPLE_USER)
  })

  it('does not affect the token or isAuthenticated', () => {
    useAuthStore.getState().setToken(makeToken({}))
    useAuthStore.getState().setCurrentUser(SAMPLE_USER)
    expect(useAuthStore.getState().isAuthenticated).toBe(true)
  })

  it('allows updating the current user', () => {
    useAuthStore.getState().setCurrentUser(SAMPLE_USER)
    const updated: CurrentUser = { ...SAMPLE_USER, email: 'alice2@example.com' }
    useAuthStore.getState().setCurrentUser(updated)
    expect(useAuthStore.getState().currentUser?.email).toBe('alice2@example.com')
  })
})
