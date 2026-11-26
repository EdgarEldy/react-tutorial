/**
 * Tests for ActivateAccountPage
 *
 * WHY these tests?
 * ActivateAccountPage is the bridge between registration and login. If it fails
 * to navigate after success, users are stranded. If a 400 (invalid/expired code)
 * does not show a message, the user has no feedback. These tests cover:
 * - Rendering: form fields are present
 * - Client-side validation: email and 6-digit code format
 * - 400 (invalid/expired code): shows backend message inline, keeps form open
 * - Success: navigates to /login
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import { ActivateAccountPage } from './ActivateAccountPage'
import type { ApiResponse } from '@/types/api'
import type { UserResponse } from '../types'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

/** Sample activated UserResponse. */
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
// MSW
// ---------------------------------------------------------------------------

const BASE = '/api/v1'
const server = setupServer()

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
 * Render ActivateAccountPage inside the providers it needs.
 * QueryClientProvider for useMutation; MemoryRouter for useNavigate.
 */
function renderActivate(): void {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/activate-account']}>
        <Routes>
          <Route path="/activate-account" element={<ActivateAccountPage />} />
          {/* Stub so navigation after success does not 404 */}
          <Route path="/login" element={<div>Login</div>} />
          <Route path="/register" element={<div>Register</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('ActivateAccountPage -- rendering', () => {
  it('renders the email and activation code fields', () => {
    renderActivate()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText('Activation code')).toBeInTheDocument()
  })

  it('renders the activate account button', () => {
    renderActivate()
    expect(screen.getByRole('button', { name: /activate account/i })).toBeInTheDocument()
  })

  it('renders a link to /register', () => {
    renderActivate()
    expect(screen.getByRole('link', { name: /register again/i })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Client-side validation
// ---------------------------------------------------------------------------

describe('ActivateAccountPage -- client-side validation', () => {
  it('shows an error when email is empty on submit', async () => {
    renderActivate()
    await userEvent.click(screen.getByRole('button', { name: /activate account/i }))
    await waitFor(() => {
      expect(screen.getByText(/email is required/i)).toBeInTheDocument()
    })
  })

  it('shows an error when email is invalid', async () => {
    renderActivate()
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email')
    await userEvent.click(screen.getByRole('button', { name: /activate account/i }))
    await waitFor(() => {
      expect(screen.getByText(/enter a valid email/i)).toBeInTheDocument()
    })
  })

  it('shows an error when activation code is not exactly 6 digits', async () => {
    renderActivate()
    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com')
    // Only 5 digits -- Zod requires exactly 6
    await userEvent.type(screen.getByLabelText('Activation code'), '12345')
    await userEvent.click(screen.getByRole('button', { name: /activate account/i }))
    await waitFor(() => {
      expect(screen.getByText(/exactly 6 digits/i)).toBeInTheDocument()
    })
  })

  it('shows an error when activation code contains non-digit characters', async () => {
    renderActivate()
    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com')
    // Contains letters -- Zod requires /^\d+$/
    await userEvent.type(screen.getByLabelText('Activation code'), '12345a')
    await userEvent.click(screen.getByRole('button', { name: /activate account/i }))
    await waitFor(() => {
      expect(screen.getByText(/only digits/i)).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// 400 -- invalid or expired activation code
// ---------------------------------------------------------------------------

describe('ActivateAccountPage -- 400 inline error', () => {
  it('shows the backend message inline when the code is invalid', async () => {
    server.use(
      http.post(`${BASE}/auth/activate-account`, () =>
        HttpResponse.json(
          { success: false, message: 'Invalid or expired activation code', data: null, timestamp: '' },
          { status: 400 },
        ),
      ),
    )
    renderActivate()
    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com')
    await userEvent.type(screen.getByLabelText('Activation code'), '999999')
    await userEvent.click(screen.getByRole('button', { name: /activate account/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid or expired activation code')
    })
  })

  it('keeps the form open after a 400 so the user can retry', async () => {
    server.use(
      http.post(`${BASE}/auth/activate-account`, () =>
        HttpResponse.json(
          { success: false, message: 'Code expired', data: null, timestamp: '' },
          { status: 400 },
        ),
      ),
    )
    renderActivate()
    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com')
    await userEvent.type(screen.getByLabelText('Activation code'), '000000')
    await userEvent.click(screen.getByRole('button', { name: /activate account/i }))

    await waitFor(() => {
      // Form is still visible
      expect(screen.getByRole('button', { name: /activate account/i })).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Success -- navigate to /login
// ---------------------------------------------------------------------------

describe('ActivateAccountPage -- success', () => {
  it('navigates to /login after successful activation', async () => {
    server.use(
      http.post(`${BASE}/auth/activate-account`, () => HttpResponse.json(ok(USER_RESPONSE))),
    )
    renderActivate()
    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com')
    await userEvent.type(screen.getByLabelText('Activation code'), '123456')
    await userEvent.click(screen.getByRole('button', { name: /activate account/i }))

    // After activation, the user is redirected to the login stub
    await waitFor(() => {
      expect(screen.getByText('Login')).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Submit button state
// ---------------------------------------------------------------------------

describe('ActivateAccountPage -- submit button', () => {
  it('disables the submit button while the request is in flight', async () => {
    server.use(
      http.post(`${BASE}/auth/activate-account`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
        return HttpResponse.json(ok(USER_RESPONSE))
      }),
    )
    renderActivate()
    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com')
    await userEvent.type(screen.getByLabelText('Activation code'), '123456')
    await userEvent.click(screen.getByRole('button', { name: /activate account/i }))

    expect(screen.getByRole('button', { name: /activating/i })).toBeDisabled()
  })
})
