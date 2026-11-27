/**
 * Tests for src/features/permissions/pages/PermissionsPage.tsx
 *
 * WHY these tests?
 * PermissionsPage renders a paginated permissions table with create and delete
 * actions (no edit, since permissions are identified by their resource:action
 * pair). These tests verify (a) the three explicit page states (loading, error,
 * empty, data), (b) the RESOURCE:ACTION combined display, and (c) that a 422
 * error from a failed delete appears as an inline row message.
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

import { PermissionsPage } from './PermissionsPage'
import type { ApiResponse, PageResponse, PermissionResponse } from '@/types/api'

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

const PERM_A: PermissionResponse = { id: 1, resource: 'PRODUCT', action: 'READ' }
const PERM_B: PermissionResponse = { id: 2, resource: 'ORDER', action: 'WRITE' }

function permsPage(items: PermissionResponse[]): PageResponse<PermissionResponse> {
  return { content: items, page: 0, size: 20, totalElements: items.length, totalPages: 1 }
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
        <PermissionsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

// ---------------------------------------------------------------------------
// Loading state
// ---------------------------------------------------------------------------

describe('PermissionsPage -- loading state', () => {
  it('shows a loading spinner while fetching permissions', () => {
    server.use(
      http.get(`${BASE}/permissions`, () => new Promise<never>(() => undefined)),
    )
    renderPage()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Error state
// ---------------------------------------------------------------------------

describe('PermissionsPage -- error state', () => {
  it('shows an error banner when the fetch fails', async () => {
    server.use(
      http.get(`${BASE}/permissions`, () =>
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
      http.get(`${BASE}/permissions`, () =>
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

describe('PermissionsPage -- empty state', () => {
  it('shows the empty state when no permissions are returned', async () => {
    server.use(
      http.get(`${BASE}/permissions`, () => HttpResponse.json(ok(permsPage([])))),
    )
    renderPage()
    await waitFor(() => {
      expect(screen.getByText(/no permissions found/i)).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// Data state
// ---------------------------------------------------------------------------

describe('PermissionsPage -- data state', () => {
  it('renders a row for each permission returned', async () => {
    server.use(
      http.get(`${BASE}/permissions`, () =>
        HttpResponse.json(ok(permsPage([PERM_A, PERM_B]))),
      ),
    )
    renderPage()
    await waitFor(() => {
      expect(screen.getByText('PRODUCT')).toBeInTheDocument()
    })
    expect(screen.getByText('ORDER')).toBeInTheDocument()
  })

  it('displays the RESOURCE:ACTION combined string in the Combined column', async () => {
    server.use(
      http.get(`${BASE}/permissions`, () =>
        HttpResponse.json(ok(permsPage([PERM_A]))),
      ),
    )
    renderPage()
    await waitFor(() => {
      expect(screen.getByText('PRODUCT:READ')).toBeInTheDocument()
    })
  })

  it('shows the Create permission button in the page header', async () => {
    server.use(
      http.get(`${BASE}/permissions`, () =>
        HttpResponse.json(ok(permsPage([PERM_A]))),
      ),
    )
    renderPage()
    await waitFor(() => {
      expect(screen.getByText('PRODUCT')).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /create permission/i })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// 422 inline error on delete
// ---------------------------------------------------------------------------

describe('PermissionsPage -- 422 inline error on delete', () => {
  it('shows the backend message inline after a failed permission delete', async () => {
    server.use(
      http.get(`${BASE}/permissions`, () =>
        HttpResponse.json(ok(permsPage([PERM_A, PERM_B]))),
      ),
      http.delete(`${BASE}/permissions/1`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Permission is assigned to roles',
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
      expect(screen.getByText('PRODUCT')).toBeInTheDocument()
    })

    // Click Delete for the first permission (PRODUCT:READ)
    const deleteButtons = screen.getAllByRole('button', { name: /delete/i })
    await userEvent.click(deleteButtons[0])

    // Confirm in the ConfirmDialog
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    const dialog = screen.getByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: /delete/i }))

    // The 422 error should appear inline in the row
    await waitFor(() => {
      expect(screen.getByText('Permission is assigned to roles')).toBeInTheDocument()
    })
  })
})
