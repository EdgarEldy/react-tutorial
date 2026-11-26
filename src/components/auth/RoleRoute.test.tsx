/**
 * Tests for RoleRoute.
 *
 * WHY these tests?
 * RoleRoute gates access to administrative sections of the application.
 * If it fails to redirect a user who lacks the required role, any user who
 * knows the URL can reach admin pages. If it blocks a user who does hold the
 * role, admins cannot do their work. These tests cover every access decision
 * RoleRoute makes.
 *
 * Tests cover:
 * - Redirect to / when the user does not hold the required role
 * - Render children when the user holds the required role
 * - Case-insensitive role comparison (JWT carries uppercase, callers may pass lowercase)
 * - Works when the user holds multiple roles and one matches
 * - Redirect when the user is not authenticated (no token at all)
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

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

/** Reset auth state before each test to avoid order-dependent results. */
beforeEach(() => {
  useAuthStore.getState().clearToken()
  localStorage.clear()
})

// ---------------------------------------------------------------------------
// RoleRoute
// ---------------------------------------------------------------------------

describe('RoleRoute', () => {
  it('redirects to / when the user does not hold the required role', () => {
    // Authenticated as USER -- not ADMIN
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
    expect(screen.getByText('Home')).toBeInTheDocument()
    expect(screen.queryByText('Users admin')).not.toBeInTheDocument()
  })

  it('renders children when the user holds the required role', () => {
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
    expect(screen.queryByText('Home')).not.toBeInTheDocument()
  })

  it('redirects when the user has an empty roles array', () => {
    // Authenticated but no roles assigned
    useAuthStore.getState().setToken(makeToken([]))
    render(
      <MemoryRouter initialEntries={['/roles']}>
        <Routes>
          <Route path="/" element={<div>Home</div>} />
          <Route element={<RoleRoute role="ADMIN" />}>
            <Route path="/roles" element={<div>Roles admin</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('Home')).toBeInTheDocument()
    expect(screen.queryByText('Roles admin')).not.toBeInTheDocument()
  })

  it('redirects to / when the user is not authenticated', () => {
    // No token -- useHasRole returns false when roles is empty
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
    expect(screen.getByText('Home')).toBeInTheDocument()
    expect(screen.queryByText('Users admin')).not.toBeInTheDocument()
  })

  it('renders children when the user holds one of multiple roles that matches', () => {
    // User has both USER and ADMIN roles
    useAuthStore.getState().setToken(makeToken(['USER', 'ADMIN']))
    render(
      <MemoryRouter initialEntries={['/permissions']}>
        <Routes>
          <Route path="/" element={<div>Home</div>} />
          <Route element={<RoleRoute role="ADMIN" />}>
            <Route path="/permissions" element={<div>Permissions admin</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('Permissions admin')).toBeInTheDocument()
  })

  it('renders children when role is passed in lowercase and JWT carries uppercase', () => {
    // useHasRole normalises both sides with toUpperCase() for case-insensitive comparison
    useAuthStore.getState().setToken(makeToken(['ADMIN']))
    render(
      <MemoryRouter initialEntries={['/users']}>
        <Routes>
          <Route path="/" element={<div>Home</div>} />
          <Route element={<RoleRoute role="admin" />}>
            <Route path="/users" element={<div>Users admin</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByText('Users admin')).toBeInTheDocument()
  })
})
