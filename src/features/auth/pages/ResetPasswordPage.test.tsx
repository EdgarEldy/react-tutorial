/**
 * Tests for ResetPasswordPage
 *
 * WHY these tests?
 * ResetPasswordPage handles POST /auth/reset-password?token=... for the
 * password-reset email flow. The one-time token is extracted from the URL
 * query string -- not from a form field -- so we can test the no-token guard
 * without touching any form input. We verify:
 * - Rendering: form fields (new_password, confirm_password) and submit button
 *   are present when a valid token is in the URL.
 * - No-token guard: "Invalid reset link" is shown immediately when ?token= is absent.
 * - Client-side validation: new_password required, the two passwords must match (Zod refine).
 * - 400 (VALIDATION / token expired): backend message shown inline; form stays open.
 * - Success: navigates to /login after a successful reset.
 * - Submit button disabled while the mutation is in flight.
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import { ResetPasswordPage } from './ResetPasswordPage'
import type { ApiResponse } from '@/types/api'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Wrap a payload in the ApiResponse envelope the backend always returns. */
function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

// ---------------------------------------------------------------------------
// MSW
// ---------------------------------------------------------------------------

const BASE = '/api/v1'
const server = setupServer()

// MSW v3 renamed the option from onUnhandledRequest to onUnhandledFrame
beforeAll(() => server.listen({ onUnhandledFrame: 'warn' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  localStorage.clear()
  vi.clearAllMocks()
})

// ---------------------------------------------------------------------------
// Test render helper
// ---------------------------------------------------------------------------

/**
 * Render ResetPasswordPage inside the providers it needs.
 * QueryClientProvider for useMutation; MemoryRouter with the token in the URL.
 *
 * @param token - Value for ?token= in the URL; null to test the no-token guard.
 */
function renderResetPassword(token: string | null = 'valid-reset-token'): void {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  // Build the path with or without the token so we can test both branches
  const path = token !== null ? `/reset-password?token=${token}` : '/reset-password'
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          {/* Stubs so navigation after success resolves without a 404 */}
          <Route path="/login" element={<div>Login</div>} />
          <Route path="/forgot-password" element={<div>Forgot</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('ResetPasswordPage -- rendering', () => {
  it('renders the new password field', () => {
    renderResetPassword()
    // Anchored regex avoids matching "Confirm New Password"
    expect(screen.getByLabelText(/^new password$/i)).toBeInTheDocument()
  })

  it('renders the confirm new password field', () => {
    renderResetPassword()
    expect(screen.getByLabelText(/confirm new password/i)).toBeInTheDocument()
  })

  it('renders the reset password button', () => {
    renderResetPassword()
    expect(screen.getByRole('button', { name: /reset password/i })).toBeInTheDocument()
  })

  it('renders a link back to sign in', () => {
    renderResetPassword()
    expect(screen.getByRole('link', { name: /back to sign in/i })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// No-token guard
// ---------------------------------------------------------------------------

describe('ResetPasswordPage -- no token in URL', () => {
  it('shows "Invalid reset link" when no token is present in the URL', () => {
    renderResetPassword(null)
    expect(screen.getByText(/invalid reset link/i)).toBeInTheDocument()
  })

  it('shows a link to request a new reset link when the token is missing', () => {
    renderResetPassword(null)
    expect(screen.getByRole('link', { name: /request a new reset link/i })).toBeInTheDocument()
  })

  it('does not render the form when no token is present', () => {
    renderResetPassword(null)
    // The reset button is part of the form; its absence confirms the guard rendered
    expect(screen.queryByRole('button', { name: /reset password/i })).not.toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Client-side validation
// ---------------------------------------------------------------------------

describe('ResetPasswordPage -- client-side validation', () => {
  it('shows an error when new password is empty on submit', async () => {
    renderResetPassword()
    await userEvent.click(screen.getByRole('button', { name: /reset password/i }))
    await waitFor(() => {
      expect(screen.getByText(/new password is required/i)).toBeInTheDocument()
    })
  })

  it('shows an error when the two passwords do not match', async () => {
    renderResetPassword()
    // Fill both fields with different values to trigger the Zod refine check
    await userEvent.type(screen.getByLabelText(/^new password$/i), 'newpassword123')
    await userEvent.type(screen.getByLabelText(/confirm new password/i), 'differentpassword')
    await userEvent.click(screen.getByRole('button', { name: /reset password/i }))
    await waitFor(() => {
      expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// 400 Validation -- invalid or expired token
// ---------------------------------------------------------------------------

describe('ResetPasswordPage -- 400 token error', () => {
  it('shows the backend message inline when 400 is returned', async () => {
    // The backend returns 400 when the token is invalid or already used
    server.use(
      http.post(`${BASE}/auth/reset-password`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Token is invalid or has expired',
            data: {
              title: 'Bad Request',
              status: 400,
              detail: 'Token is invalid or has expired',
              instance: '/api/v1/auth/reset-password',
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )
    renderResetPassword()
    await userEvent.type(screen.getByLabelText(/^new password$/i), 'newpassword123')
    await userEvent.type(screen.getByLabelText(/confirm new password/i), 'newpassword123')
    await userEvent.click(screen.getByRole('button', { name: /reset password/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Token is invalid or has expired')
    })
  })

  it('keeps the form open after a 400 so the user can request a new link', async () => {
    server.use(
      http.post(`${BASE}/auth/reset-password`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Reset token expired',
            data: {
              title: 'Bad Request',
              status: 400,
              detail: 'Reset token expired',
              instance: '/api/v1/auth/reset-password',
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )
    renderResetPassword()
    await userEvent.type(screen.getByLabelText(/^new password$/i), 'newpassword123')
    await userEvent.type(screen.getByLabelText(/confirm new password/i), 'newpassword123')
    await userEvent.click(screen.getByRole('button', { name: /reset password/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument()
    })
    // The form is still visible after the error; the user can copy a new link
    expect(screen.getByRole('button', { name: /reset password/i })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Success
// ---------------------------------------------------------------------------

describe('ResetPasswordPage -- success', () => {
  it('navigates to /login after a successful password reset', async () => {
    server.use(
      http.post(`${BASE}/auth/reset-password`, () => HttpResponse.json(ok(null))),
    )
    renderResetPassword()
    await userEvent.type(screen.getByLabelText(/^new password$/i), 'newpassword123')
    await userEvent.type(screen.getByLabelText(/confirm new password/i), 'newpassword123')
    await userEvent.click(screen.getByRole('button', { name: /reset password/i }))

    await waitFor(() => {
      // The Login stub route is now rendered after navigate('/login')
      expect(screen.getByText('Login')).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Submit button state
// ---------------------------------------------------------------------------

describe('ResetPasswordPage -- submit button', () => {
  it('disables the submit button while the mutation is in flight', async () => {
    // Delay the response to observe the isPending state before it resolves
    server.use(
      http.post(`${BASE}/auth/reset-password`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
        return HttpResponse.json(ok(null))
      }),
    )
    renderResetPassword()
    await userEvent.type(screen.getByLabelText(/^new password$/i), 'newpassword123')
    await userEvent.type(screen.getByLabelText(/confirm new password/i), 'newpassword123')
    await userEvent.click(screen.getByRole('button', { name: /reset password/i }))

    // Immediately after click the button text changes to "Resetting..." and becomes disabled
    expect(screen.getByRole('button', { name: /resetting/i })).toBeDisabled()
  })
})
