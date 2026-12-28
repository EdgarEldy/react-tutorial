/**
 * Tests for src/features/users/pages/UsersPage.tsx
 *
 * WHY these tests?
 * UsersPage is the entry point for RBAC user administration. These tests
 * verify (a) the three explicit page states (loading, error, empty, data),
 * (b) that lock/unlock and delete action buttons are disabled on the current
 * user's own row to prevent self-lockout, and (c) that 422 errors from lock
 * and delete mutations appear as inline row errors.
 */

import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  afterAll,
  afterEach,
  beforeEach,
} from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import { UsersPage } from './UsersPage'
import { useAuthStore } from '@/stores/auth.store'
import type { ApiResponse, PageResponse } from '@/types/api'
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

/** The currently authenticated admin, id=1. */
const CURRENT_USER = {
  id: 1,
  first_name: 'Alice',
  last_name: 'Smith',
  username: 'alice',
  email: 'alice@example.com',
  enabled: true,
  account_locked: false,
  roles: [{ id: 1, role_name: 'ADMIN', permissions: [] }],
}

/** A second user (not the current admin). */
const OTHER_USER: UserResponse = {
  id: 2,
  first_name: 'Bob',
  last_name: 'Jones',
  username: 'bob',
  email: 'bob@example.com',
  enabled: true,
  account_locked: false,
  roles: [],
}

function usersPage(items: UserResponse[]): PageResponse<UserResponse> {
  return { content: items, page: 0, size: 10, totalElements: items.length, totalPages: 1 }
}

// ---------------------------------------------------------------------------
// MSW
// ---------------------------------------------------------------------------

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'warn' }))
afterAll(() => server.close())

beforeEach(() => {
  useAuthStore.setState({
    currentUser: CURRENT_USER,
    roles: ['ADMIN'],
    permissions: [],
    token: 'fake.test.token',
    isAuthenticated: true,
    isAdmin: true,
    claims: null,
  })
  localStorage.setItem('token', 'fake.test.token')
})

afterEach(() => {
  server.resetHandlers()
  localStorage.clear()
  vi.clearAllMocks()
  useAuthStore.getState().clearToken()
})

// ---------------------------------------------------------------------------
// Render helper
// ---------------------------------------------------------------------------

function renderPage(): void {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <UsersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

// ---------------------------------------------------------------------------
// Loading state
// ---------------------------------------------------------------------------

describe('UsersPage -- loading state', () => {
  it('shows a loading spinner while fetching users', () => {
    // A never-resolving promise keeps the query in loading state
    server.use(
      http.get(`${BASE}/users`, () => new Promise<never>(() => undefined)),
    )
    renderPage()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Error state
// ---------------------------------------------------------------------------

describe('UsersPage -- error state', () => {
  it('shows an error banner when the fetch fails', async () => {
    server.use(
      http.get(`${BASE}/users`, () =>
        HttpResponse.json(
          { success: false, message: 'Server error', data: null, timestamp: '' },
          { status: 500 },
        ),
      ),
    )
    renderPage()
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument()
    })
  })

  it('shows a retry button in the error state', async () => {
    server.use(
      http.get(`${BASE}/users`, () =>
        HttpResponse.json(
          { success: false, message: 'Server error', data: null, timestamp: '' },
          { status: 500 },
        ),
      ),
    )
    renderPage()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------

describe('UsersPage -- empty state', () => {
  it('shows the empty state when no users are returned', async () => {
    server.use(
      http.get(`${BASE}/users`, () =>
        HttpResponse.json(ok(usersPage([]))),
      ),
    )
    renderPage()
    await waitFor(() => {
      expect(screen.getByText(/no users found/i)).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Data state
// ---------------------------------------------------------------------------

describe('UsersPage -- data state', () => {
  it('renders a row for each user returned', async () => {
    server.use(
      http.get(`${BASE}/users`, () =>
        HttpResponse.json(ok(usersPage([CURRENT_USER, OTHER_USER]))),
      ),
    )
    renderPage()
    await waitFor(() => {
      expect(screen.getByText('alice')).toBeInTheDocument()
    })
    expect(screen.getByText('bob')).toBeInTheDocument()
  })

  it('displays each user email in the table', async () => {
    server.use(
      http.get(`${BASE}/users`, () =>
        HttpResponse.json(ok(usersPage([OTHER_USER]))),
      ),
    )
    renderPage()
    await waitFor(() => {
      expect(screen.getByText('bob@example.com')).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Self-row button disabled
// ---------------------------------------------------------------------------

describe('UsersPage -- own-row action restrictions', () => {
  beforeEach(() => {
    server.use(
      http.get(`${BASE}/users`, () =>
        HttpResponse.json(ok(usersPage([CURRENT_USER, OTHER_USER]))),
      ),
    )
  })

  it('disables the Lock button on the current user row', async () => {
    renderPage()
    await waitFor(() => {
      expect(screen.getByText('alice')).toBeInTheDocument()
    })
    await userEvent.click(screen.getAllByRole('button', { name: /open menu/i })[0])
    expect(screen.getByRole('menuitem', { name: /lock/i })).toHaveAttribute('data-disabled')
  })

  it('enables the Lock button on another user row', async () => {
    renderPage()
    await waitFor(() => {
      expect(screen.getByText('bob')).toBeInTheDocument()
    })

    await userEvent.click(screen.getAllByRole('button', { name: /open menu/i })[1])
    expect(screen.getByRole('menuitem', { name: /lock/i })).not.toHaveAttribute('data-disabled')
  })

  it('disables the Delete button on the current user row', async () => {
    renderPage()
    await waitFor(() => {
      expect(screen.getByText('alice')).toBeInTheDocument()
    })

    await userEvent.click(screen.getAllByRole('button', { name: /open menu/i })[0])
    expect(screen.getByRole('menuitem', { name: /delete/i })).toHaveAttribute('data-disabled')
  })

  it('enables the Delete button on another user row', async () => {
    renderPage()
    await waitFor(() => {
      expect(screen.getByText('bob')).toBeInTheDocument()
    })

    await userEvent.click(screen.getAllByRole('button', { name: /open menu/i })[1])
    expect(screen.getByRole('menuitem', { name: /delete/i })).not.toHaveAttribute('data-disabled')
  })
})

// ---------------------------------------------------------------------------
// 422 inline error on lock
// ---------------------------------------------------------------------------

describe('UsersPage -- 422 inline error on lock', () => {
  it('shows the backend error message inline in the row when lock returns 422', async () => {
    server.use(
      http.get(`${BASE}/users`, () =>
        HttpResponse.json(ok(usersPage([CURRENT_USER, OTHER_USER]))),
      ),
      http.patch(`${BASE}/users/2/lock`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Account lock failed',
            data: null,
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )
    renderPage()

    // Wait for bob's row to appear
    await waitFor(() => {
      expect(screen.getByText('bob')).toBeInTheDocument()
    })

    await userEvent.click(screen.getAllByRole('button', { name: /open menu/i })[1])
    await userEvent.click(screen.getByRole('menuitem', { name: /lock/i }))

    await waitFor(() => {
      expect(screen.getByText('Account lock failed')).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// 422 inline error on delete
// ---------------------------------------------------------------------------

describe('UsersPage -- 422 inline error on delete', () => {
  it('shows the backend error message inline after a failed delete', async () => {
    server.use(
      http.get(`${BASE}/users`, () =>
        HttpResponse.json(ok(usersPage([CURRENT_USER, OTHER_USER]))),
      ),
      http.delete(`${BASE}/users/2`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Cannot delete user with active orders',
            data: null,
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )
    renderPage()

    // Wait for the data to load
    await waitFor(() => {
      expect(screen.getByText('bob')).toBeInTheDocument()
    })

    await userEvent.click(screen.getAllByRole('button', { name: /open menu/i })[1])
    await userEvent.click(screen.getByRole('menuitem', { name: /delete/i }))

    // Wait for the ConfirmDialog to appear, then click the confirm button
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    const dialog = screen.getByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: /delete/i }))

    // The 422 error message should appear inline in the row
    await waitFor(() => {
      expect(screen.getByText('Cannot delete user with active orders')).toBeInTheDocument()
    })
  })
})

describe('UsersPage -- own account before the profile is loaded', () => {
  it('disables delete on the row matching the token subject', async () => {
    useAuthStore.setState({ currentUser: null, claims: { sub: 'ada', roles: ['ADMIN'], permissions: [], exp: 0, jti: '1' } })
    const self = { id: 9, first_name: 'Ada', last_name: 'L', username: 'ada', email: 'ada@x.io', enabled: true, account_locked: false, roles: [] }
    server.use(
      http.get(`${BASE}/users`, () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: { content: [self], page: 0, size: 10, totalElements: 1, totalPages: 1 },
          timestamp: '',
        }),
      ),
    )
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: /open menu/i }))

    expect(await screen.findByRole('menuitem', { name: /delete/i })).toHaveAttribute('data-disabled')
  })
})
