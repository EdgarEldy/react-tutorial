/**
 * Tests for src/features/roles/dialogs/RoleFormDialog.tsx
 *
 * WHY these tests?
 * RoleFormDialog handles both create and edit mode via a nullable role prop.
 * These tests verify that create mode calls POST /roles, that edit mode
 * pre-fills the form and calls PUT /roles/{id}, that a 400 VALIDATION error
 * maps fieldErrors onto the role_name field, and that a 422 BUSINESS_RULE
 * error shows the backend message inline without closing the dialog.
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import { RoleFormDialog } from './RoleFormDialog'
import type { ApiResponse, RoleResponse } from '@/types/api'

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

const EXISTING_ROLE: RoleResponse = { id: 5, role_name: 'MANAGER', permissions: [] }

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
// Render helpers
// ---------------------------------------------------------------------------

function renderCreateDialog(onClose = vi.fn()): { onClose: ReturnType<typeof vi.fn> } {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={qc}>
      <RoleFormDialog open={true} onClose={onClose} role={null} />
    </QueryClientProvider>,
  )
  return { onClose }
}

function renderEditDialog(
  role: RoleResponse = EXISTING_ROLE,
  onClose = vi.fn(),
): { onClose: ReturnType<typeof vi.fn> } {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={qc}>
      <RoleFormDialog open={true} onClose={onClose} role={role} />
    </QueryClientProvider>,
  )
  return { onClose }
}

// ---------------------------------------------------------------------------
// Create mode
// ---------------------------------------------------------------------------

describe('RoleFormDialog -- create mode', () => {
  it('renders the Create role title when role is null', () => {
    renderCreateDialog()
    expect(screen.getByRole('heading', { name: /create role/i })).toBeInTheDocument()
  })

  it('renders an empty role name field in create mode', () => {
    renderCreateDialog()
    const input = screen.getByRole('textbox', { name: /role name/i })
    expect(input).toHaveValue('')
  })

  it('renders a Create button in create mode', () => {
    renderCreateDialog()
    expect(screen.getByRole('button', { name: /^create$/i })).toBeInTheDocument()
  })

  it('calls POST /roles and closes the dialog on success', async () => {
    const newRole: RoleResponse = { id: 99, role_name: 'ANALYST', permissions: [] }
    server.use(
      http.post(`${BASE}/roles`, () => HttpResponse.json(ok(newRole))),
    )

    const { onClose } = renderCreateDialog()

    await userEvent.type(screen.getByRole('textbox', { name: /role name/i }), 'ANALYST')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce()
    })
  })

  it('blocks submission when role name is empty (Zod validation)', async () => {
    renderCreateDialog()
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))
    await waitFor(() => {
      expect(screen.getByText(/role name is required/i)).toBeInTheDocument()
    })
  })

  it('disables the Create button while the request is pending', async () => {
    server.use(
      http.post(`${BASE}/roles`, () => new Promise<never>(() => undefined)),
    )
    renderCreateDialog()
    await userEvent.type(screen.getByRole('textbox', { name: /role name/i }), 'ANALYST')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled()
    })
  })
})

// ---------------------------------------------------------------------------
// Edit mode
// ---------------------------------------------------------------------------

describe('RoleFormDialog -- edit mode', () => {
  it('renders the Edit role title when role is provided', () => {
    renderEditDialog()
    expect(screen.getByRole('heading', { name: /edit role/i })).toBeInTheDocument()
  })

  it('pre-fills the role name field with the existing role name', () => {
    renderEditDialog()
    expect(screen.getByDisplayValue('MANAGER')).toBeInTheDocument()
  })

  it('renders a Save changes button in edit mode', () => {
    renderEditDialog()
    expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument()
  })

  it('calls PUT /roles/{id} and closes the dialog on success', async () => {
    const updated: RoleResponse = { ...EXISTING_ROLE, role_name: 'SENIOR_MANAGER' }
    server.use(
      http.put(`${BASE}/roles/5`, () => HttpResponse.json(ok(updated))),
    )

    const { onClose } = renderEditDialog()

    const input = screen.getByDisplayValue('MANAGER')
    await userEvent.clear(input)
    await userEvent.type(input, 'SENIOR_MANAGER')

    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce()
    })
  })
})

// ---------------------------------------------------------------------------
// 400 VALIDATION: fieldErrors mapped onto role_name
// ---------------------------------------------------------------------------

describe('RoleFormDialog -- 400 VALIDATION', () => {
  it('shows the field error on the role_name input after a 400 response', async () => {
    server.use(
      http.post(`${BASE}/roles`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Validation failed',
              status: 400,
              detail: 'Input validation error',
              instance: '/api/v1/roles',
              fieldErrors: { role_name: 'Role name must not be blank' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )

    renderCreateDialog()

    await userEvent.type(screen.getByRole('textbox', { name: /role name/i }), 'x')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(screen.getByText('Role name must not be blank')).toBeInTheDocument()
    })
  })

  it('keeps the dialog open after a 400 error', async () => {
    server.use(
      http.post(`${BASE}/roles`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Validation failed',
              status: 400,
              detail: 'Input validation error',
              instance: '/api/v1/roles',
              fieldErrors: { role_name: 'Role name must not be blank' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )

    const { onClose } = renderCreateDialog()

    await userEvent.type(screen.getByRole('textbox', { name: /role name/i }), 'x')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(screen.getByText('Role name must not be blank')).toBeInTheDocument()
    })

    expect(onClose).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------
// 422 BUSINESS_RULE: message shown inline, dialog stays open
// ---------------------------------------------------------------------------

describe('RoleFormDialog -- 422 BUSINESS_RULE', () => {
  it('shows the backend message inline after a 422 response', async () => {
    server.use(
      http.post(`${BASE}/roles`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Role name already exists',
            data: {
              title: 'Business rule violation',
              status: 422,
              detail: 'Role name already exists',
              instance: '/api/v1/roles',
            },
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )

    renderCreateDialog()

    await userEvent.type(screen.getByRole('textbox', { name: /role name/i }), 'ADMIN')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(screen.getByText('Role name already exists')).toBeInTheDocument()
    })
  })

  it('does not close the dialog after a 422 response', async () => {
    server.use(
      http.post(`${BASE}/roles`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Role name already exists',
            data: {
              title: 'Business rule violation',
              status: 422,
              detail: 'Role name already exists',
              instance: '/api/v1/roles',
            },
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )

    const { onClose } = renderCreateDialog()

    await userEvent.type(screen.getByRole('textbox', { name: /role name/i }), 'ADMIN')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(screen.getByText('Role name already exists')).toBeInTheDocument()
    })

    expect(onClose).not.toHaveBeenCalled()
  })
})
