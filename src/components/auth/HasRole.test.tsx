/**
 * Tests for HasRole and HasPermission conditional-render components.
 *
 * WHY these tests?
 * HasRole and HasPermission gate ADMIN-only actions (delete buttons, create
 * dialogs) throughout the application. If they render when they should not,
 * non-admins see buttons that will return 403. These tests verify the
 * show/hide behaviour for all combinations.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

import { HasRole } from './HasRole'
import { HasPermission } from './HasPermission'
import { useAuthStore } from '@/stores/auth.store'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeToken(roles: string[] = [], permissions: string[] = []): string {
  const payload = {
    sub: 'alice',
    roles,
    permissions,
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

beforeEach(() => {
  useAuthStore.getState().clearToken()
  localStorage.clear()
})

// ---------------------------------------------------------------------------
// HasRole
// ---------------------------------------------------------------------------

describe('HasRole', () => {
  it('renders children when the user holds the required role', () => {
    useAuthStore.getState().setToken(makeToken(['ADMIN']))
    render(
      <HasRole role="ADMIN">
        <button>Delete</button>
      </HasRole>,
    )
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
  })

  it('renders nothing when the user does not hold the required role', () => {
    useAuthStore.getState().setToken(makeToken(['USER']))
    render(
      <HasRole role="ADMIN">
        <button>Delete</button>
      </HasRole>,
    )
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })

  it('renders nothing when the user is not authenticated', () => {
    // No token set
    render(
      <HasRole role="ADMIN">
        <button>Delete</button>
      </HasRole>,
    )
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })

  it('renders the fallback when the user does not hold the role', () => {
    useAuthStore.getState().setToken(makeToken(['USER']))
    render(
      <HasRole role="ADMIN" fallback={<span>No access</span>}>
        <button>Delete</button>
      </HasRole>,
    )
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
    expect(screen.getByText('No access')).toBeInTheDocument()
  })

  it('is case-insensitive: renders when "admin" matches ADMIN role', () => {
    // JWT carries uppercase 'ADMIN'; passing lowercase 'admin' should still match
    useAuthStore.getState().setToken(makeToken(['ADMIN']))
    render(
      <HasRole role="admin">
        <button>Delete</button>
      </HasRole>,
    )
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
  })

  it('renders when user holds multiple roles and one matches', () => {
    useAuthStore.getState().setToken(makeToken(['USER', 'ADMIN']))
    render(
      <HasRole role="ADMIN">
        <button>Delete</button>
      </HasRole>,
    )
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// HasPermission
// ---------------------------------------------------------------------------

describe('HasPermission', () => {
  it('renders children when the user holds the required permission', () => {
    useAuthStore.getState().setToken(makeToken([], ['PRODUCT:WRITE']))
    render(
      <HasPermission permission="PRODUCT:WRITE">
        <button>Edit product</button>
      </HasPermission>,
    )
    expect(screen.getByRole('button', { name: 'Edit product' })).toBeInTheDocument()
  })

  it('renders nothing when the user does not hold the required permission', () => {
    useAuthStore.getState().setToken(makeToken([], ['PRODUCT:READ']))
    render(
      <HasPermission permission="PRODUCT:WRITE">
        <button>Edit product</button>
      </HasPermission>,
    )
    expect(screen.queryByRole('button', { name: 'Edit product' })).not.toBeInTheDocument()
  })

  it('renders nothing when the user is not authenticated', () => {
    render(
      <HasPermission permission="PRODUCT:WRITE">
        <button>Edit product</button>
      </HasPermission>,
    )
    expect(screen.queryByRole('button', { name: 'Edit product' })).not.toBeInTheDocument()
  })

  it('renders the fallback when the user lacks the permission', () => {
    useAuthStore.getState().setToken(makeToken([], []))
    render(
      <HasPermission permission="PRODUCT:WRITE" fallback={<span>Read only</span>}>
        <button>Edit product</button>
      </HasPermission>,
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByText('Read only')).toBeInTheDocument()
  })
})
