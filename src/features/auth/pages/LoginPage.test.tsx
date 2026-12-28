/**
 * Tests for LoginPage
 *
 * WHY these tests?
 * LoginPage has a critical special case: a 401 from POST /auth/login must show
 * the backend message inline, NOT redirect to /login (which would be a loop).
 * These tests verify that behaviour, the return-URL navigation, and that the
 * submit button is disabled during the in-flight request.
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import { LoginPage } from './LoginPage'
import type { ApiResponse } from '@/types/api'
import type { AuthResponse, UserResponse } from '../types'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

/** Build a minimal valid JWT that is structurally correct but not signature-verified. */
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

const AUTH_RESPONSE: AuthResponse = {
  access_token: makeToken(['USER']),
  token_type: 'Bearer',
  refresh_token: 'refresh',
  expires_in: 3600,
}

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
 * Render LoginPage inside the providers it needs:
 * QueryClientProvider (for useMutation), MemoryRouter (for useNavigate / useSearchParams).
 *
 * @param initialPath - The URL to start at, used to test returnUrl handling.
 */
function renderLogin(initialPath = '/login'): void {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          {/* Stub routes so navigation does not 404 */}
          <Route path="/" element={<div>Home</div>} />
          <Route path="/register" element={<div>Register</div>} />
          <Route path="/forgot-password" element={<div>Forgot</div>} />
          <Route path="/customers" element={<div>Customers</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('LoginPage -- rendering', () => {
  it('renders the email and password fields', () => {
    renderLogin()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument()
  })

  it('renders the sign in button', () => {
    renderLogin()
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
  })

  it('renders a link to /register', () => {
    renderLogin()
    expect(screen.getByRole('link', { name: /register/i })).toBeInTheDocument()
  })

  it('renders a link to /forgot-password', () => {
    renderLogin()
    expect(screen.getByRole('link', { name: /forgot your password/i })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Form validation
// ---------------------------------------------------------------------------

describe('LoginPage -- client-side validation', () => {
  it('shows an error when email is empty on submit', async () => {
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))
    await waitFor(() => {
      expect(screen.getByText(/email is required/i)).toBeInTheDocument()
    })
  })

  it('shows an error when email is invalid', async () => {
    renderLogin()
    await userEvent.type(screen.getByLabelText(/email/i), 'not-an-email')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))
    await waitFor(() => {
      expect(screen.getByText(/enter a valid email/i)).toBeInTheDocument()
    })
  })

  it('shows an error when password is empty on submit', async () => {
    renderLogin()
    await userEvent.type(screen.getByLabelText(/email/i), 'alice@example.com')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))
    await waitFor(() => {
      expect(screen.getByText(/password is required/i)).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// 401 stays on the form (the critical special case)
// ---------------------------------------------------------------------------

describe('LoginPage -- 401 inline error (no redirect)', () => {
  it('shows the backend message inline when 401 is returned', async () => {
    server.use(
      http.post(`${BASE}/auth/login`, () =>
        HttpResponse.json(
          { success: false, message: 'Invalid credentials', data: null, timestamp: '' },
          { status: 401 },
        ),
      ),
    )
    renderLogin()
    await userEvent.type(screen.getByLabelText(/email/i), 'alice@example.com')
    await userEvent.type(screen.getByLabelText(/^password$/i), 'wrongpassword')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid credentials')
    })
  })

  it('still shows the form after a 401 (no navigation away)', async () => {
    server.use(
      http.post(`${BASE}/auth/login`, () =>
        HttpResponse.json(
          { success: false, message: 'Account locked', data: null, timestamp: '' },
          { status: 401 },
        ),
      ),
    )
    renderLogin()
    await userEvent.type(screen.getByLabelText(/email/i), 'alice@example.com')
    await userEvent.type(screen.getByLabelText(/^password$/i), 'password')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      // The form is still visible (not navigated away)
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Return-URL handling on success
// ---------------------------------------------------------------------------

describe('LoginPage -- return URL navigation', () => {
  it('navigates to / when no returnUrl is in the query string', async () => {
    server.use(
      http.post(`${BASE}/auth/login`, () => HttpResponse.json(ok(AUTH_RESPONSE))),
      http.get(`${BASE}/auth/me`, () => HttpResponse.json(ok(USER_RESPONSE))),
    )
    renderLogin('/login')
    await userEvent.type(screen.getByLabelText(/email/i), 'alice@example.com')
    await userEvent.type(screen.getByLabelText(/^password$/i), 'password123')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByText('Home')).toBeInTheDocument()
    })
  })

  it('navigates to the returnUrl after successful login', async () => {
    server.use(
      http.post(`${BASE}/auth/login`, () => HttpResponse.json(ok(AUTH_RESPONSE))),
      http.get(`${BASE}/auth/me`, () => HttpResponse.json(ok(USER_RESPONSE))),
    )
    renderLogin('/login?returnUrl=%2Fcustomers')
    await userEvent.type(screen.getByLabelText(/email/i), 'alice@example.com')
    await userEvent.type(screen.getByLabelText(/^password$/i), 'password123')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByText('Customers')).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Submit button state
// ---------------------------------------------------------------------------

describe('LoginPage -- submit button', () => {
  it('disables the submit button while the request is in flight', async () => {
    // Use a delayed response to observe the pending state
    server.use(
      http.post(`${BASE}/auth/login`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
        return HttpResponse.json(ok(AUTH_RESPONSE))
      }),
      http.get(`${BASE}/auth/me`, () => HttpResponse.json(ok(USER_RESPONSE))),
    )
    renderLogin()
    await userEvent.type(screen.getByLabelText(/email/i), 'alice@example.com')
    await userEvent.type(screen.getByLabelText(/^password$/i), 'password123')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))

    // Button should be disabled immediately after click
    expect(screen.getByRole('button', { name: /signing in/i })).toBeDisabled()
  })
})

describe('LoginPage -- failures and unsafe return URLs', () => {
  /** Fills both fields and submits the form. */
  async function signIn(): Promise<void> {
    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com')
    await userEvent.type(screen.getByPlaceholderText('••••••••'), 'secret')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  }

  it('shows the message of a server error', async () => {
    server.use(
      http.post(`${BASE}/auth/login`, () =>
        HttpResponse.json({ success: false, message: 'Server exploded', data: null, timestamp: '' }, { status: 500 }),
      ),
    )
    renderLogin()
    await signIn()

    expect(await screen.findByRole('alert')).toHaveTextContent('Server exploded')
  })

  it('goes home when the return URL points to another host', async () => {
    server.use(
      http.post(`${BASE}/auth/login`, () => HttpResponse.json(ok(AUTH_RESPONSE))),
      http.get(`${BASE}/auth/me`, () => HttpResponse.json(ok(USER_RESPONSE))),
    )
    renderLogin('/login?returnUrl=//evil.example/x')
    await signIn()

    expect(await screen.findByText('Home')).toBeInTheDocument()
  })
})
