/**
 * Tests for HasPermission.
 *
 * WHY these tests?
 * HasPermission gates fine-grained UI actions (edit buttons, create dialogs)
 * behind RESOURCE:ACTION permission strings from the JWT. If it renders when
 * it should not, users see buttons that will return 403. These tests verify
 * every access decision HasPermission makes.
 *
 * Tests cover:
 * - Renders children when the user holds the required permission
 * - Renders nothing when the user does not hold the required permission
 * - Renders nothing when the user is not authenticated
 * - Renders the fallback element when provided and the user lacks the permission
 * - Case-insensitive comparison (JWT uses uppercase, callers may pass lowercase)
 * - User with multiple permissions: renders when one matches
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

import { HasPermission } from './HasPermission'
import { useAuthStore } from '@/stores/auth.store'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a minimal valid JWT for testing. */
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

/** Reset auth state before each test. */
beforeEach(() => {
  useAuthStore.getState().clearToken()
  localStorage.clear()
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
    // No token; permissions array is empty
    render(
      <HasPermission permission="PRODUCT:WRITE">
        <button>Edit product</button>
      </HasPermission>,
    )
    expect(screen.queryByRole('button', { name: 'Edit product' })).not.toBeInTheDocument()
  })

  it('renders nothing when the user has an empty permissions array', () => {
    useAuthStore.getState().setToken(makeToken([], []))
    render(
      <HasPermission permission="CATEGORY:WRITE">
        <button>Create category</button>
      </HasPermission>,
    )
    expect(screen.queryByRole('button', { name: 'Create category' })).not.toBeInTheDocument()
  })

  it('renders the fallback when the user lacks the permission', () => {
    useAuthStore.getState().setToken(makeToken([], ['PRODUCT:READ']))
    render(
      <HasPermission permission="PRODUCT:WRITE" fallback={<span>Read only</span>}>
        <button>Edit product</button>
      </HasPermission>,
    )
    expect(screen.queryByRole('button', { name: 'Edit product' })).not.toBeInTheDocument()
    expect(screen.getByText('Read only')).toBeInTheDocument()
  })

  it('renders children when user holds multiple permissions and one matches', () => {
    useAuthStore.getState().setToken(
      makeToken([], ['PRODUCT:READ', 'PRODUCT:WRITE', 'CATEGORY:READ']),
    )
    render(
      <HasPermission permission="CATEGORY:READ">
        <button>View categories</button>
      </HasPermission>,
    )
    expect(screen.getByRole('button', { name: 'View categories' })).toBeInTheDocument()
  })

  it('renders children when permission is passed in lowercase and JWT carries uppercase', () => {
    // useHasPermission normalises both sides with toUpperCase() for case-insensitive comparison
    useAuthStore.getState().setToken(makeToken([], ['ORDER:READ']))
    render(
      <HasPermission permission="order:read">
        <button>View orders</button>
      </HasPermission>,
    )
    expect(screen.getByRole('button', { name: 'View orders' })).toBeInTheDocument()
  })

  it('renders nothing when no fallback is provided and the user lacks the permission', () => {
    useAuthStore.getState().setToken(makeToken([], []))
    const { container } = render(
      <HasPermission permission="USER:DELETE">
        <button>Delete user</button>
      </HasPermission>,
    )
    // The component renders an empty React fragment -- the container has no buttons
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    // The fragment itself is empty (null fallback)
    expect(container.textContent).toBe('')
  })
})
