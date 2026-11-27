/**
 * Tests for src/features/users/dialogs/EditUserDialog.tsx
 *
 * WHY these tests?
 * EditUserDialog is the form surface for updating a user's username and email.
 * These tests verify that the form pre-fills from the user prop, that a
 * successful PUT closes the dialog, that a 400 VALIDATION error maps
 * fieldErrors onto the right form fields, and that a 422 BUSINESS_RULE error
 * shows the backend message inline without closing the dialog.
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import { EditUserDialog } from './EditUserDialog'
import type { ApiResponse } from '@/types/api'
import type { UserResponse } from '../types'

// ---------------------------------------------------------------------------
// Mock toast to prevent real toast rendering
// ---------------------------------------------------------------------------

vi.mock('@/lib/toast', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    loading: vi.fn(() => ''),
    dismiss: vi.fn(),
  },
}))

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const SAMPLE_USER: UserResponse = {
  id: 7,
  first_name: 'Carol',
  last_name: 'White',
  username: 'carol',
  email: 'carol@example.com',
  enabled: true,
  account_locked: false,
  roles: [],
}

const BASE = '/api/v1'

// ---------------------------------------------------------------------------
// MSW server
// ---------------------------------------------------------------------------

const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'warn' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.clearAllMocks()
})

// ---------------------------------------------------------------------------
// Render helper
// ---------------------------------------------------------------------------

interface RenderOptions {
  open?: boolean
  user?: UserResponse | null
  onClose?: () => void
}

function renderDialog(opts: RenderOptions = {}): { onClose: ReturnType<typeof vi.fn> } {
  const onClose = opts.onClose ?? vi.fn()
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={qc}>
      <EditUserDialog
        open={opts.open ?? true}
        onClose={onClose}
        user={opts.user !== undefined ? opts.user : SAMPLE_USER}
      />
    </QueryClientProvider>,
  )
  return { onClose }
}

// ---------------------------------------------------------------------------
// Pre-population
// ---------------------------------------------------------------------------

describe('EditUserDialog -- pre-population', () => {
  it('pre-fills the username field from the user prop', () => {
    renderDialog()
    expect(screen.getByDisplayValue('carol')).toBeInTheDocument()
  })

  it('pre-fills the email field from the user prop', () => {
    renderDialog()
    expect(screen.getByDisplayValue('carol@example.com')).toBeInTheDocument()
  })

  it('renders the Edit user dialog title', () => {
    renderDialog()
    expect(screen.getByRole('heading', { name: /edit user/i })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Successful submission
// ---------------------------------------------------------------------------

describe('EditUserDialog -- successful submission', () => {
  it('calls PUT /users/{id} and closes the dialog on success', async () => {
    const updatedUser: UserResponse = { ...SAMPLE_USER, username: 'carol2' }
    server.use(
      http.put(`${BASE}/users/7`, () =>
        HttpResponse.json(ok(updatedUser)),
      ),
    )

    const { onClose } = renderDialog()

    const usernameInput = screen.getByDisplayValue('carol')
    await userEvent.clear(usernameInput)
    await userEvent.type(usernameInput, 'carol2')

    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce()
    })
  })

  it('disables the Save button while the request is in flight', async () => {
    // A never-resolving promise keeps the mutation in pending state
    server.use(
      http.put(`${BASE}/users/7`, () => new Promise<never>(() => undefined)),
    )

    renderDialog()

    const usernameInput = screen.getByDisplayValue('carol')
    await userEvent.clear(usernameInput)
    await userEvent.type(usernameInput, 'carol2')

    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled()
    })
  })
})

// ---------------------------------------------------------------------------
// 400 VALIDATION: fieldErrors mapped onto form fields
// ---------------------------------------------------------------------------

describe('EditUserDialog -- 400 VALIDATION', () => {
  it('shows the username field error returned by the backend', async () => {
    server.use(
      http.put(`${BASE}/users/7`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Validation failed',
              status: 400,
              detail: 'Input validation error',
              instance: '/api/v1/users/7',
              fieldErrors: { username: 'Username already taken' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )

    renderDialog()

    const usernameInput = screen.getByDisplayValue('carol')
    await userEvent.clear(usernameInput)
    await userEvent.type(usernameInput, 'carol2')

    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(screen.getByText('Username already taken')).toBeInTheDocument()
    })
  })

  it('keeps the dialog open after a 400 error', async () => {
    server.use(
      http.put(`${BASE}/users/7`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Validation failed',
              status: 400,
              detail: 'Input validation error',
              instance: '/api/v1/users/7',
              fieldErrors: { email: 'Email already in use' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )

    const { onClose } = renderDialog()

    const emailInput = screen.getByDisplayValue('carol@example.com')
    await userEvent.clear(emailInput)
    await userEvent.type(emailInput, 'other@example.com')

    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(screen.getByText('Email already in use')).toBeInTheDocument()
    })

    expect(onClose).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------
// 422 BUSINESS_RULE: message shown inline, dialog stays open
// ---------------------------------------------------------------------------

describe('EditUserDialog -- 422 BUSINESS_RULE', () => {
  it('shows the backend message inline on a 422 response', async () => {
    server.use(
      http.put(`${BASE}/users/7`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Username is already in use by another account',
            data: {
              title: 'Business rule violation',
              status: 422,
              detail: 'Username is already in use by another account',
              instance: '/api/v1/users/7',
            },
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )

    renderDialog()

    const usernameInput = screen.getByDisplayValue('carol')
    await userEvent.clear(usernameInput)
    await userEvent.type(usernameInput, 'taken')

    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(
        screen.getByText('Username is already in use by another account'),
      ).toBeInTheDocument()
    })
  })

  it('does not close the dialog after a 422 response', async () => {
    server.use(
      http.put(`${BASE}/users/7`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Business rule error',
            data: {
              title: 'Business rule violation',
              status: 422,
              detail: 'Business rule error',
              instance: '/api/v1/users/7',
            },
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )

    const { onClose } = renderDialog()

    const usernameInput = screen.getByDisplayValue('carol')
    await userEvent.clear(usernameInput)
    await userEvent.type(usernameInput, 'taken')

    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(screen.getByText('Business rule error')).toBeInTheDocument()
    })

    expect(onClose).not.toHaveBeenCalled()
  })
})
