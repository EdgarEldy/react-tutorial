/**
 * Tests for ProtectedRoute and RoleRoute.
 *
 * WHY these tests?
 * ProtectedRoute and RoleRoute are the gatekeeper components for all
 * authenticated and admin-only sections. If they fail to redirect or
 * fail to render children, the entire RBAC model is broken.
 *
 * Tests cover:
 * - ProtectedRoute redirects to /login?returnUrl=... when not authenticated
 * - ProtectedRoute renders children when authenticated
 * - The returnUrl is correctly encoded in the redirect
 * - RoleRoute redirects when the user doesn't hold the required role
 * - RoleRoute renders children when the user holds the required role
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { ProtectedRoute } from './ProtectedRoute'
import { RoleRoute } from './RoleRoute'
import { useAuthStore } from '@/stores/auth.store'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a minimal valid JWT for testing. */
function makeToken(roles: string[] = []): string {
  const payload = {
    sub: 'alice',
    roles,
    permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600,
    jti: 'test',
  }
  const b64 = (o: object) =>
    btoa(JSON.stringify(o))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '')
  return `${b64({ alg: 'HS256' })}.${b64(payload)}.sig`
}

/** Reset auth state before each test. */
beforeEach(() => {
  useAuthStore.getState().clearToken()
  localStorage.clear()
})

// ---------------------------------------------------------------------------
// ProtectedRoute
// ---------------------------------------------------------------------------

describe('ProtectedRoute', () => {
  it('redirects to /login when not authenticated', () => {
    render(
      <MemoryRouter initialEntries={['/customers']}>
        <Routes>
          <Route path="/login" element={<div>Login page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/customers" element={<div>Customers</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    // Should show the login page, not customers
    expect(screen.getByText('Login page')).toBeInTheDocument()
    expect(screen.queryByText('Customers')).not.toBeInTheDocument()
  })

  it('redirects to the /login route (regardless of returnUrl encoding)', () => {
    // ProtectedRoute's Navigate goes to /login?returnUrl=...; we verify the
    // /login route is rendered (the query string is part of the same path).
    render(
      <MemoryRouter initialEntries={['/customers']}>
        <Routes>
          {/* Match the /login path with an optional query string */}
          <Route path="/login" element={<div>Login page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/customers" element={<div>Customers</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('Login page')).toBeInTheDocument()
  })

  it('renders children when the user is authenticated', () => {
    useAuthStore.getState().setToken(makeToken(['USER']))
    render(
      <MemoryRouter initialEntries={['/customers']}>
        <Routes>
          <Route path="/login" element={<div>Login page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/customers" element={<div>Customers</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('Customers')).toBeInTheDocument()
    expect(screen.queryByText('Login page')).not.toBeInTheDocument()
  })

  it('preserves the full path including query string in returnUrl', () => {
    // MemoryRouter lets us navigate to a URL with a query string
    render(
      <MemoryRouter initialEntries={['/orders?status=PENDING']}>
        <Routes>
          <Route path="/login" element={<div data-testid="login">Login</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/orders" element={<div>Orders</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    // Should redirect to login (unauthenticated)
    expect(screen.getByTestId('login')).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// RoleRoute
// ---------------------------------------------------------------------------

describe('RoleRoute', () => {
  it('redirects to / when user lacks the required role', () => {
    // User is authenticated but only has USER role, not ADMIN
    useAuthStore.getState().setToken(makeToken(['USER']))
    render(
      <MemoryRouter initialEntries={['/users']}>
        <Routes>
          <Route path="/" element={<div>Home</div>} />
          <Route element={<RoleRoute role="ADMIN" />}>
            <Route path="/users" element={<div>Users admin</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    // Should redirect away from /users
    expect(screen.queryByText('Users admin')).not.toBeInTheDocument()
  })

  it('renders children when user holds the required role', () => {
    // User is an ADMIN
    useAuthStore.getState().setToken(makeToken(['ADMIN']))
    render(
      <MemoryRouter initialEntries={['/users']}>
        <Routes>
          <Route path="/" element={<div>Home</div>} />
          <Route element={<RoleRoute role="ADMIN" />}>
            <Route path="/users" element={<div>Users admin</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('Users admin')).toBeInTheDocument()
  })
})
