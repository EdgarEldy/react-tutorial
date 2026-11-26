/**
 * Tests for RegisterPage
 *
 * WHY these tests?
 * RegisterPage has three important server-side error paths that must not
 * degrade to a blank screen or an unexpected navigation:
 * - 422 (BUSINESS_RULE): username/email already taken; show inline message,
 *   keep form open.
 * - 400 (VALIDATION): fieldErrors from the backend mapped onto the matching
 *   form fields via form.setError().
 * - Success: replace the form with a "Check your email" message and do NOT
 *   auto-navigate (the account is disabled until activated).
 *
 * Client-side validation covers required fields and the cross-field
 * password-match refinement.
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import { RegisterPage } from './RegisterPage'
import type { ApiResponse } from '@/types/api'
import type { UserResponse } from '../types'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Wrap a payload in the ApiResponse envelope the backend always returns. */
function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

/** Sample UserResponse for a newly registered (disabled) account. */
const USER_RESPONSE: UserResponse = {
  id: 2,
  first_name: 'Jane',
  last_name: 'Doe',
  username: 'janedoe',
  email: 'jane@example.com',
  enabled: false,
  account_locked: false,
  roles: [],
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
 * Render RegisterPage inside the providers it needs.
 * QueryClientProvider for useMutation; MemoryRouter for useNavigate.
 */
function renderRegister(): void {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          {/* Stubs so navigation does not 404 */}
          <Route path="/activate-account" element={<div>Activate</div>} />
          <Route path="/login" element={<div>Login</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

/**
 * Fill in all required fields with valid values, optionally overriding some.
 * Avoids duplicating setup across multiple tests.
 */
async function fillForm(overrides: Partial<Record<string, string>> = {}): Promise<void> {
  const values = {
    'First name': 'Jane',
    'Last name': 'Doe',
    'Username': 'janedoe',
    'Email': 'jane@example.com',
    'Password': 'password123',
    'Confirm password': 'password123',
    ...overrides,
  }

  if (values['First name']) await userEvent.type(screen.getByLabelText('First name'), values['First name'])
  if (values['Last name']) await userEvent.type(screen.getByLabelText('Last name'), values['Last name'])
  if (values['Username']) await userEvent.type(screen.getByLabelText('Username'), values['Username'])
  if (values['Email']) await userEvent.type(screen.getByLabelText('Email'), values['Email'])
  if (values['Password']) await userEvent.type(screen.getByLabelText('Password'), values['Password'])
  if (values['Confirm password']) await userEvent.type(screen.getByLabelText('Confirm password'), values['Confirm password'])
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('RegisterPage -- rendering', () => {
  it('renders all form fields', () => {
    renderRegister()
    expect(screen.getByLabelText('First name')).toBeInTheDocument()
    expect(screen.getByLabelText('Last name')).toBeInTheDocument()
    expect(screen.getByLabelText('Username')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    expect(screen.getByLabelText('Confirm password')).toBeInTheDocument()
  })

  it('renders the create account button', () => {
    renderRegister()
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument()
  })

  it('renders a link to /login', () => {
    renderRegister()
    expect(screen.getByRole('link', { name: /sign in/i })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Client-side validation
// ---------------------------------------------------------------------------

describe('RegisterPage -- client-side validation', () => {
  it('shows an error when first name is empty on submit', async () => {
    renderRegister()
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))
    await waitFor(() => {
      expect(screen.getByText(/first name is required/i)).toBeInTheDocument()
    })
  })

  it('shows an error when email is invalid', async () => {
    renderRegister()
    await userEvent.type(screen.getByLabelText('First name'), 'Jane')
    await userEvent.type(screen.getByLabelText('Last name'), 'Doe')
    await userEvent.type(screen.getByLabelText('Username'), 'janedoe')
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email')
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))
    await waitFor(() => {
      expect(screen.getByText(/enter a valid email/i)).toBeInTheDocument()
    })
  })

  it('shows an error when username is shorter than 3 characters', async () => {
    renderRegister()
    await userEvent.type(screen.getByLabelText('First name'), 'Jane')
    await userEvent.type(screen.getByLabelText('Last name'), 'Doe')
    await userEvent.type(screen.getByLabelText('Username'), 'ab')
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))
    await waitFor(() => {
      expect(screen.getByText(/at least 3 characters/i)).toBeInTheDocument()
    })
  })

  it('shows an error when passwords do not match', async () => {
    renderRegister()
    // All required fields must be valid for the cross-field refinement to run
    await userEvent.type(screen.getByLabelText('First name'), 'Jane')
    await userEvent.type(screen.getByLabelText('Last name'), 'Doe')
    await userEvent.type(screen.getByLabelText('Username'), 'janedoe')
    await userEvent.type(screen.getByLabelText('Email'), 'jane@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'password123')
    // Confirm password intentionally differs
    await userEvent.type(screen.getByLabelText('Confirm password'), 'different999')
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))
    await waitFor(() => {
      expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// 422 Business Rule -- username or email already taken
// ---------------------------------------------------------------------------

describe('RegisterPage -- 422 inline error', () => {
  it('shows the backend message inline when 422 is returned', async () => {
    server.use(
      http.post(`${BASE}/auth/register`, () =>
        HttpResponse.json(
          { success: false, message: 'Username already taken', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    renderRegister()
    await fillForm()
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Username already taken')
    })
  })

  it('keeps the form open after a 422 so the user can correct the conflict', async () => {
    server.use(
      http.post(`${BASE}/auth/register`, () =>
        HttpResponse.json(
          { success: false, message: 'Email already registered', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    renderRegister()
    await fillForm()
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))

    await waitFor(() => {
      // The form is still visible (no navigation occurred)
      expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// 400 Validation -- fieldErrors mapped onto form fields
// ---------------------------------------------------------------------------

describe('RegisterPage -- 400 field errors', () => {
  it('maps a backend fieldError onto the matching form field', async () => {
    // The backend returns 400 with fieldErrors inside ProblemDetail
    server.use(
      http.post(`${BASE}/auth/register`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Bad Request',
              status: 400,
              detail: 'Validation failed',
              instance: '/api/v1/auth/register',
              fieldErrors: { username: 'Username is not allowed' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )
    renderRegister()
    await fillForm()
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))

    await waitFor(() => {
      expect(screen.getByText('Username is not allowed')).toBeInTheDocument()
    })
  })

  it('keeps the form open after a 400 so the user can fix the field errors', async () => {
    server.use(
      http.post(`${BASE}/auth/register`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Bad Request',
              status: 400,
              detail: 'Validation failed',
              instance: '/api/v1/auth/register',
              fieldErrors: { email: 'Email format is not valid' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )
    renderRegister()
    await fillForm()
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Success state
// ---------------------------------------------------------------------------

describe('RegisterPage -- success', () => {
  it('replaces the form with a "Check your email" message after successful registration', async () => {
    server.use(
      http.post(`${BASE}/auth/register`, () => HttpResponse.json(ok(USER_RESPONSE))),
    )
    renderRegister()
    await fillForm()
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))

    await waitFor(() => {
      expect(screen.getByText(/check your email/i)).toBeInTheDocument()
    })
    // The registration form is gone -- no auto-login with a disabled account
    expect(screen.queryByRole('button', { name: /create account/i })).not.toBeInTheDocument()
  })

  it('shows a link to the activation page in the success state', async () => {
    server.use(
      http.post(`${BASE}/auth/register`, () => HttpResponse.json(ok(USER_RESPONSE))),
    )
    renderRegister()
    await fillForm()
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /activation page/i })).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Submit button state
// ---------------------------------------------------------------------------

describe('RegisterPage -- submit button', () => {
  it('disables the submit button while the request is in flight', async () => {
    // Delay the response so we can observe the pending state
    server.use(
      http.post(`${BASE}/auth/register`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
        return HttpResponse.json(ok(USER_RESPONSE))
      }),
    )
    renderRegister()
    await fillForm()
    await userEvent.click(screen.getByRole('button', { name: /create account/i }))

    // Immediately after click the button text changes to "Creating account..." and disables
    expect(screen.getByRole('button', { name: /creating account/i })).toBeDisabled()
  })
})
