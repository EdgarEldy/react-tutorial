/**
 * Tests for ProfilePage
 *
 * WHY these tests?
 * ProfilePage reads profile data from the Zustand auth store (currentUser,
 * roles, permissions) that was populated during login/session restore; no
 * initial HTTP call is made. The edit dialog calls PUT /users/{id} via
 * useMutation. We verify:
 * - Initial render shows the values stored in the auth store.
 * - The edit dialog opens on click and pre-populates the fields.
 * - The submit button is disabled while the mutation is in flight (isPending).
 * - On success: the dialog closes and a toast confirmation is shown.
 * - On 422 (BUSINESS_RULE): the backend message appears inline; dialog stays open.
 * - On 400 (VALIDATION): fieldErrors are mapped to the matching form fields; dialog stays open.
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import { ProfilePage } from './ProfilePage'
import { useAuthStore } from '@/stores/auth.store'
import { toast } from '@/lib/toast'
import type { ApiResponse } from '@/types/api'
import type { UserResponse } from '../types'

// ---------------------------------------------------------------------------
// Mock toast so we can assert on calls without rendering a Toaster component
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

/** Wrap a payload in the ApiResponse envelope the backend always returns. */
function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

/** Minimal current user to populate the auth store before each test. */
const CURRENT_USER = {
  id: 1,
  first_name: 'Alice',
  last_name: 'Smith',
  username: 'alice',
  email: 'alice@example.com',
  enabled: true,
  account_locked: false,
  roles: [],
}

/** Profile returned by PUT /users/1 on a successful update. */
const UPDATED_USER: UserResponse = {
  ...CURRENT_USER,
  username: 'alice_updated',
  email: 'alice_new@example.com',
}

// ---------------------------------------------------------------------------
// MSW
// ---------------------------------------------------------------------------

const BASE = '/api/v1'
const server = setupServer()

// MSW v3 renamed the option from onUnhandledRequest to onUnhandledFrame
beforeAll(() => server.listen({ onUnhandledFrame: 'warn' }))
afterAll(() => server.close())

beforeEach(() => {
  // Populate the Zustand auth store before rendering. ProfilePage reads
  // currentUser, roles and permissions directly from the store; it does not
  // fire any GET request on mount.
  useAuthStore.setState({
    currentUser: CURRENT_USER,
    roles: ['USER', 'ADMIN'],
    permissions: ['PRODUCT:READ', 'PRODUCT:WRITE'],
    token: 'fake.test.token',
    isAuthenticated: true,
    isAdmin: true,
    claims: null,
  })
})

afterEach(() => {
  server.resetHandlers()
  localStorage.clear()
  vi.clearAllMocks()
  // Reset the store back to its empty state so tests are fully isolated
  useAuthStore.getState().clearToken()
})

// ---------------------------------------------------------------------------
// Test render helper
// ---------------------------------------------------------------------------

/**
 * Render ProfilePage inside the providers it needs.
 * QueryClientProvider is required for useMutation; MemoryRouter for any Link elements.
 */
function renderProfile(): void {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

describe('ProfilePage -- rendering', () => {
  it('renders the first name from the auth store', () => {
    renderProfile()
    expect(screen.getByText('Alice')).toBeInTheDocument()
  })

  it('renders the last name from the auth store', () => {
    renderProfile()
    expect(screen.getByText('Smith')).toBeInTheDocument()
  })

  it('renders the email from the auth store', () => {
    renderProfile()
    expect(screen.getByText('alice@example.com')).toBeInTheDocument()
  })

  it('renders roles sourced from JWT claims via the auth store', () => {
    renderProfile()
    // Roles come from useAuth().roles (JWT claims), not from /auth/me
    expect(screen.getByText('USER')).toBeInTheDocument()
    expect(screen.getByText('ADMIN')).toBeInTheDocument()
  })

  it('renders permissions sourced from JWT claims via the auth store', () => {
    renderProfile()
    // Permissions come from useAuth().permissions (JWT claims)
    expect(screen.getByText('PRODUCT:READ')).toBeInTheDocument()
    expect(screen.getByText('PRODUCT:WRITE')).toBeInTheDocument()
  })

  it('renders the Edit profile button', () => {
    renderProfile()
    expect(screen.getByRole('button', { name: /edit profile/i })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Edit dialog: open and pre-population
// ---------------------------------------------------------------------------

describe('ProfilePage -- edit dialog', () => {
  it('opens the dialog when Edit profile is clicked', async () => {
    renderProfile()
    await userEvent.click(screen.getByRole('button', { name: /edit profile/i }))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
  })

  it('pre-populates the username field with the current value', async () => {
    renderProfile()
    await userEvent.click(screen.getByRole('button', { name: /edit profile/i }))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    expect(screen.getByLabelText(/username/i)).toHaveValue('alice')
  })

  it('pre-populates the email field with the current value', async () => {
    renderProfile()
    await userEvent.click(screen.getByRole('button', { name: /edit profile/i }))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    expect(screen.getByLabelText(/email/i)).toHaveValue('alice@example.com')
  })
})

// ---------------------------------------------------------------------------
// Submit button pending state
// ---------------------------------------------------------------------------

describe('ProfilePage -- submit button', () => {
  it('disables the submit button while the mutation is in flight', async () => {
    // hold the response until the pending state has been checked
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    server.use(
      http.put(`${BASE}/users/1`, async () => {
        await gate
        return HttpResponse.json(ok(UPDATED_USER))
      }),
    )
    renderProfile()
    await userEvent.click(screen.getByRole('button', { name: /edit profile/i }))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))
    // The button text changes to "Saving..." and becomes disabled while isPending
    expect(await screen.findByRole('button', { name: /saving/i })).toBeDisabled()
    release()
  })
})

// ---------------------------------------------------------------------------
// Success
// ---------------------------------------------------------------------------

describe('ProfilePage -- success', () => {
  it('closes the dialog after a successful profile update', async () => {
    server.use(
      http.put(`${BASE}/users/1`, () => HttpResponse.json(ok(UPDATED_USER))),
    )
    renderProfile()
    await userEvent.click(screen.getByRole('button', { name: /edit profile/i }))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  it('shows a toast confirmation after a successful profile update', async () => {
    server.use(
      http.put(`${BASE}/users/1`, () => HttpResponse.json(ok(UPDATED_USER))),
    )
    renderProfile()
    await userEvent.click(screen.getByRole('button', { name: /edit profile/i }))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Profile updated successfully')
    })
  })
})

// ---------------------------------------------------------------------------
// 422 Business Rule: username or email already in use
// ---------------------------------------------------------------------------

describe('ProfilePage -- 422 inline error', () => {
  it('shows the backend message inline in the dialog when 422 is returned', async () => {
    server.use(
      http.put(`${BASE}/users/1`, () =>
        HttpResponse.json(
          { success: false, message: 'Username already in use', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    renderProfile()
    await userEvent.click(screen.getByRole('button', { name: /edit profile/i }))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Username already in use')
    })
  })

  it('keeps the dialog open after a 422 so the user can correct the conflict', async () => {
    server.use(
      http.put(`${BASE}/users/1`, () =>
        HttpResponse.json(
          { success: false, message: 'Email already in use', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    renderProfile()
    await userEvent.click(screen.getByRole('button', { name: /edit profile/i }))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument()
    })
    // The dialog must remain open so the user can enter a different value
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// 400 Validation: fieldErrors mapped onto form fields
// ---------------------------------------------------------------------------

describe('ProfilePage -- 400 field errors', () => {
  it('maps a backend fieldError for username onto the username form field', async () => {
    server.use(
      http.put(`${BASE}/users/1`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Bad Request',
              status: 400,
              detail: 'Validation failed',
              instance: '/api/v1/users/1',
              fieldErrors: { username: 'Username is not allowed' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )
    renderProfile()
    await userEvent.click(screen.getByRole('button', { name: /edit profile/i }))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(screen.getByText('Username is not allowed')).toBeInTheDocument()
    })
  })

  it('maps a backend fieldError for email onto the email form field', async () => {
    server.use(
      http.put(`${BASE}/users/1`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Bad Request',
              status: 400,
              detail: 'Validation failed',
              instance: '/api/v1/users/1',
              fieldErrors: { email: 'Email format is not valid' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )
    renderProfile()
    await userEvent.click(screen.getByRole('button', { name: /edit profile/i }))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(screen.getByText('Email format is not valid')).toBeInTheDocument()
    })
  })

  it('keeps the dialog open after a 400 so the user can fix the field errors', async () => {
    server.use(
      http.put(`${BASE}/users/1`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Bad Request',
              status: 400,
              detail: 'Validation failed',
              instance: '/api/v1/users/1',
              fieldErrors: { username: 'Username must be unique' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )
    renderProfile()
    await userEvent.click(screen.getByRole('button', { name: /edit profile/i }))
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(screen.getByText('Username must be unique')).toBeInTheDocument()
    })
    // The dialog stays open to let the user correct the error
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
