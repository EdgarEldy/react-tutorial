/**
 * Tests for ForgotPasswordPage
 *
 * WHY these tests?
 * ForgotPasswordPage has an intentional anti-information-leak design: it always
 * shows the same neutral confirmation screen after submission, whether or not
 * the email exists. These tests
 * verify:
 * - Rendering: form fields are present
 * - Client-side validation: email is required and must be valid
 * - Always-200 flow: the confirmation screen is shown after successful submission
 * - Error path: a server error shows its message, while a 4xx answer stays neutral
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import { ForgotPasswordPage } from './ForgotPasswordPage'
import type { ApiResponse } from '@/types/api'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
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
 * Render ForgotPasswordPage inside the providers it needs.
 * QueryClientProvider for useMutation; MemoryRouter for <Link to="/login">.
 */
function renderForgotPassword(): void {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/forgot-password']}>
        <Routes>
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/login" element={<div>Login</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('ForgotPasswordPage -- rendering', () => {
  it('renders the email field', () => {
    renderForgotPassword()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
  })

  it('renders the send reset link button', () => {
    renderForgotPassword()
    expect(screen.getByRole('button', { name: /send reset link/i })).toBeInTheDocument()
  })

  it('renders a link back to /login', () => {
    renderForgotPassword()
    expect(screen.getByRole('link', { name: /back to sign in/i })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Client-side validation
// ---------------------------------------------------------------------------

describe('ForgotPasswordPage -- client-side validation', () => {
  it('shows an error when email is empty on submit', async () => {
    renderForgotPassword()
    await userEvent.click(screen.getByRole('button', { name: /send reset link/i }))
    await waitFor(() => {
      expect(screen.getByText(/email is required/i)).toBeInTheDocument()
    })
  })

  it('shows an error when email is invalid', async () => {
    renderForgotPassword()
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email')
    await userEvent.click(screen.getByRole('button', { name: /send reset link/i }))
    await waitFor(() => {
      expect(screen.getByText(/enter a valid email/i)).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Always-200 flow
// ---------------------------------------------------------------------------

describe('ForgotPasswordPage -- always-200 confirmation', () => {
  it('shows the neutral confirmation screen after a successful submission', async () => {
    // Backend always returns 200 regardless of whether the email exists
    server.use(
      http.post(`${BASE}/auth/forgot-password`, () => HttpResponse.json(ok(null))),
    )
    renderForgotPassword()
    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com')
    await userEvent.click(screen.getByRole('button', { name: /send reset link/i }))

    await waitFor(() => {
      expect(screen.getByText(/check your email/i)).toBeInTheDocument()
    })
  })

  it('hides the form after submission and shows only the confirmation', async () => {
    server.use(
      http.post(`${BASE}/auth/forgot-password`, () => HttpResponse.json(ok(null))),
    )
    renderForgotPassword()
    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com')
    await userEvent.click(screen.getByRole('button', { name: /send reset link/i }))

    await waitFor(() => {
      // The form button is gone; only the confirmation is shown
      expect(screen.queryByRole('button', { name: /send reset link/i })).not.toBeInTheDocument()
    })
  })

  it('shows the server message instead of a confirmation on a 5xx error', async () => {
    server.use(
      http.post(`${BASE}/auth/forgot-password`, () =>
        HttpResponse.json(
          { success: false, message: 'Internal server error', data: null, timestamp: '' },
          { status: 500 },
        ),
      ),
    )
    renderForgotPassword()
    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com')
    await userEvent.click(screen.getByRole('button', { name: /send reset link/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
    expect(screen.queryByText(/check your email/i)).not.toBeInTheDocument()
  })

  it('stays neutral on a 4xx answer so accounts cannot be enumerated', async () => {
    server.use(
      http.post(`${BASE}/auth/forgot-password`, () =>
        HttpResponse.json({ success: false, message: 'Unknown', data: null, timestamp: '' }, { status: 404 }),
      ),
    )
    renderForgotPassword()
    await userEvent.type(screen.getByLabelText('Email'), 'nobody@example.com')
    await userEvent.click(screen.getByRole('button', { name: /send reset link/i }))

    expect(await screen.findByText(/check your email/i)).toBeInTheDocument()
  })

  it('shows a "back to sign in" link in the confirmation screen', async () => {
    server.use(
      http.post(`${BASE}/auth/forgot-password`, () => HttpResponse.json(ok(null))),
    )
    renderForgotPassword()
    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com')
    await userEvent.click(screen.getByRole('button', { name: /send reset link/i }))

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /back to sign in/i })).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Submit button state
// ---------------------------------------------------------------------------

describe('ForgotPasswordPage -- submit button', () => {
  it('disables the submit button while the request is in flight', async () => {
    server.use(
      http.post(`${BASE}/auth/forgot-password`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
        return HttpResponse.json(ok(null))
      }),
    )
    renderForgotPassword()
    await userEvent.type(screen.getByLabelText('Email'), 'alice@example.com')
    await userEvent.click(screen.getByRole('button', { name: /send reset link/i }))

    expect(screen.getByRole('button', { name: /sending/i })).toBeDisabled()
  })
})
