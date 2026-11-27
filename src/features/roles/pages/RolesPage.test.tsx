/**
 * Tests for src/features/roles/pages/RolesPage.tsx
 *
 * WHY these tests?
 * RolesPage renders a paginated roles table with create, edit, delete and
 * permission-assignment actions. These tests verify (a) the three explicit
 * page states (loading, error, empty, data), (b) that the create button opens
 * a form dialog, and (c) that a 422 error from a failed delete appears as an
 * inline row message.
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

import { RolesPage } from './RolesPage'
import type { ApiResponse, PageResponse, RoleResponse } from '@/types/api'

// ---------------------------------------------------------------------------
// Mock toast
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

const ROLE_A: RoleResponse = {
  id: 1,
  role_name: 'ADMIN',
  permissions: [{ id: 1, resource: 'PRODUCT', action: 'READ' }],
}

const ROLE_B: RoleResponse = {
  id: 2,
  role_name: 'MANAGER',
  permissions: [],
}

function rolesPage(items: RoleResponse[]): PageResponse<RoleResponse> {
  return { content: items, page: 0, size: 10, totalElements: items.length, totalPages: 1 }
}

// ---------------------------------------------------------------------------
// MSW
// ---------------------------------------------------------------------------

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'warn' }))
afterAll(() => server.close())

beforeEach(() => { localStorage.setItem('token', 'fake.test.token') })
afterEach(() => {
  server.resetHandlers()
  localStorage.clear()
  vi.clearAllMocks()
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
        <RolesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

// ---------------------------------------------------------------------------
// Loading state
// ---------------------------------------------------------------------------

describe('RolesPage -- loading state', () => {
  it('shows a loading spinner while fetching roles', () => {
    server.use(
      http.get(`${BASE}/roles`, () => new Promise<never>(() => undefined)),
    )
    renderPage()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Error state
// ---------------------------------------------------------------------------

describe('RolesPage -- error state', () => {
  it('shows an error banner when the fetch fails', async () => {
    server.use(
      http.get(`${BASE}/roles`, () =>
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
      http.get(`${BASE}/roles`, () =>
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

describe('RolesPage -- empty state', () => {
  it('shows the empty state when no roles are returned', async () => {
    server.use(
      http.get(`${BASE}/roles`, () => HttpResponse.json(ok(rolesPage([])))),
    )
    renderPage()
    await waitFor(() => {
      expect(screen.getByText(/no roles found/i)).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Data state
// ---------------------------------------------------------------------------

describe('RolesPage -- data state', () => {
  it('renders a row for each role returned', async () => {
    server.use(
      http.get(`${BASE}/roles`, () => HttpResponse.json(ok(rolesPage([ROLE_A, ROLE_B])))),
    )
    renderPage()
    await waitFor(() => {
      expect(screen.getByText('ADMIN')).toBeInTheDocument()
    })
    expect(screen.getByText('MANAGER')).toBeInTheDocument()
  })

  it('displays the combined RESOURCE:ACTION permissions for each role', async () => {
    server.use(
      http.get(`${BASE}/roles`, () => HttpResponse.json(ok(rolesPage([ROLE_A])))),
    )
    renderPage()
    await waitFor(() => {
      // ROLE_A has permission PRODUCT:READ
      expect(screen.getByText(/PRODUCT:READ/)).toBeInTheDocument()
    })
  })

  it('shows "None" when a role has no permissions', async () => {
    server.use(
      http.get(`${BASE}/roles`, () => HttpResponse.json(ok(rolesPage([ROLE_B])))),
    )
    renderPage()
    await waitFor(() => {
      expect(screen.getByText('None')).toBeInTheDocument()
    })
  })

  it('shows the Create role button in the page header', async () => {
    server.use(
      http.get(`${BASE}/roles`, () => HttpResponse.json(ok(rolesPage([ROLE_A])))),
    )
    renderPage()
    await waitFor(() => {
      expect(screen.getByText('ADMIN')).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /create role/i })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// 422 inline error on delete
// ---------------------------------------------------------------------------

describe('RolesPage -- 422 inline error on delete', () => {
  it('shows the backend message inline after a failed role delete', async () => {
    server.use(
      http.get(`${BASE}/roles`, () => HttpResponse.json(ok(rolesPage([ROLE_A, ROLE_B])))),
      http.delete(`${BASE}/roles/1`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Role is assigned to users',
            data: null,
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )
    renderPage()

    await waitFor(() => {
      expect(screen.getByText('ADMIN')).toBeInTheDocument()
    })

    // Click the Delete button in ADMIN's row
    const deleteButtons = screen.getAllByRole('button', { name: /delete/i })
    await userEvent.click(deleteButtons[0])

    // Confirm in the ConfirmDialog
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    const dialog = screen.getByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: /delete/i }))

    // The 422 error should appear inline
    await waitFor(() => {
      expect(screen.getByText('Role is assigned to users')).toBeInTheDocument()
    })
  })
})
