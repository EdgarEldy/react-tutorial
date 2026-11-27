/**
 * Tests for src/features/permissions/dialogs/PermissionFormDialog.tsx
 *
 * WHY these tests?
 * PermissionFormDialog is the create-only form for RESOURCE:ACTION permissions.
 * These tests verify that the form renders with empty fields, that a successful
 * POST /permissions closes the dialog, that Zod blocks blank submissions, that a
 * 400 VALIDATION error maps fieldErrors onto the resource and action fields, and
 * that a 422 BUSINESS_RULE error shows the backend message inline without
 * closing the dialog.
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import { PermissionFormDialog } from './PermissionFormDialog'
import type { ApiResponse, PermissionResponse } from '@/types/api'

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

function renderDialog(onClose = vi.fn()): { onClose: ReturnType<typeof vi.fn> } {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={qc}>
      <PermissionFormDialog open={true} onClose={onClose} />
    </QueryClientProvider>,
  )
  return { onClose }
}

// ---------------------------------------------------------------------------
// Form rendering
// ---------------------------------------------------------------------------

describe('PermissionFormDialog -- form rendering', () => {
  it('renders the Create permission dialog title', () => {
    renderDialog()
    expect(screen.getByRole('heading', { name: /create permission/i })).toBeInTheDocument()
  })

  it('renders an empty Resource field', () => {
    renderDialog()
    expect(screen.getByRole('textbox', { name: /resource/i })).toHaveValue('')
  })

  it('renders an empty Action field', () => {
    renderDialog()
    expect(screen.getByRole('textbox', { name: /action/i })).toHaveValue('')
  })

  it('renders a Create button', () => {
    renderDialog()
    expect(screen.getByRole('button', { name: /^creating$|^create$/i })).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Successful submission
// ---------------------------------------------------------------------------

describe('PermissionFormDialog -- successful submission', () => {
  it('calls POST /permissions and closes the dialog on success', async () => {
    const newPerm: PermissionResponse = { id: 42, resource: 'REPORT', action: 'READ' }
    server.use(
      http.post(`${BASE}/permissions`, () => HttpResponse.json(ok(newPerm))),
    )

    const { onClose } = renderDialog()

    await userEvent.type(screen.getByRole('textbox', { name: /resource/i }), 'REPORT')
    await userEvent.type(screen.getByRole('textbox', { name: /action/i }), 'READ')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce()
    })
  })

  it('disables the Create button while the request is pending', async () => {
    server.use(
      http.post(`${BASE}/permissions`, () => new Promise<never>(() => undefined)),
    )

    renderDialog()

    await userEvent.type(screen.getByRole('textbox', { name: /resource/i }), 'REPORT')
    await userEvent.type(screen.getByRole('textbox', { name: /action/i }), 'READ')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /creating/i })).toBeDisabled()
    })
  })
})

// ---------------------------------------------------------------------------
// Zod client-side validation
// ---------------------------------------------------------------------------

describe('PermissionFormDialog -- Zod validation', () => {
  it('shows the resource required error when resource is blank', async () => {
    renderDialog()
    await userEvent.type(screen.getByRole('textbox', { name: /action/i }), 'READ')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(screen.getByText(/resource is required/i)).toBeInTheDocument()
    })
  })

  it('shows the action required error when action is blank', async () => {
    renderDialog()
    await userEvent.type(screen.getByRole('textbox', { name: /resource/i }), 'PRODUCT')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(screen.getByText(/action is required/i)).toBeInTheDocument()
    })
  })
})

// ---------------------------------------------------------------------------
// 400 VALIDATION: fieldErrors mapped onto form fields
// ---------------------------------------------------------------------------

describe('PermissionFormDialog -- 400 VALIDATION', () => {
  it('shows the resource field error returned by the backend', async () => {
    server.use(
      http.post(`${BASE}/permissions`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Validation failed',
              status: 400,
              detail: 'Input validation error',
              instance: '/api/v1/permissions',
              fieldErrors: { resource: 'Resource must not be blank' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )

    renderDialog()

    await userEvent.type(screen.getByRole('textbox', { name: /resource/i }), 'x')
    await userEvent.type(screen.getByRole('textbox', { name: /action/i }), 'READ')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(screen.getByText('Resource must not be blank')).toBeInTheDocument()
    })
  })

  it('shows the action field error returned by the backend', async () => {
    server.use(
      http.post(`${BASE}/permissions`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Validation failed',
              status: 400,
              detail: 'Input validation error',
              instance: '/api/v1/permissions',
              fieldErrors: { action: 'Action must not be blank' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )

    renderDialog()

    await userEvent.type(screen.getByRole('textbox', { name: /resource/i }), 'PRODUCT')
    await userEvent.type(screen.getByRole('textbox', { name: /action/i }), 'x')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(screen.getByText('Action must not be blank')).toBeInTheDocument()
    })
  })

  it('keeps the dialog open after a 400 error', async () => {
    server.use(
      http.post(`${BASE}/permissions`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Validation failed',
              status: 400,
              detail: 'Input validation error',
              instance: '/api/v1/permissions',
              fieldErrors: { resource: 'Resource must not be blank' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )

    const { onClose } = renderDialog()

    await userEvent.type(screen.getByRole('textbox', { name: /resource/i }), 'x')
    await userEvent.type(screen.getByRole('textbox', { name: /action/i }), 'READ')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(screen.getByText('Resource must not be blank')).toBeInTheDocument()
    })

    expect(onClose).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------
// 422 BUSINESS_RULE: message shown inline, dialog stays open
// ---------------------------------------------------------------------------

describe('PermissionFormDialog -- 422 BUSINESS_RULE', () => {
  it('shows the backend message inline after a 422 response', async () => {
    server.use(
      http.post(`${BASE}/permissions`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Permission PRODUCT:READ already exists',
            data: {
              title: 'Business rule violation',
              status: 422,
              detail: 'Permission PRODUCT:READ already exists',
              instance: '/api/v1/permissions',
            },
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )

    renderDialog()

    await userEvent.type(screen.getByRole('textbox', { name: /resource/i }), 'PRODUCT')
    await userEvent.type(screen.getByRole('textbox', { name: /action/i }), 'READ')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(screen.getByText('Permission PRODUCT:READ already exists')).toBeInTheDocument()
    })
  })

  it('does not close the dialog after a 422 response', async () => {
    server.use(
      http.post(`${BASE}/permissions`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Permission already exists',
            data: {
              title: 'Business rule violation',
              status: 422,
              detail: 'Permission already exists',
              instance: '/api/v1/permissions',
            },
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )

    const { onClose } = renderDialog()

    await userEvent.type(screen.getByRole('textbox', { name: /resource/i }), 'PRODUCT')
    await userEvent.type(screen.getByRole('textbox', { name: /action/i }), 'READ')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    await waitFor(() => {
      expect(screen.getByText('Permission already exists')).toBeInTheDocument()
    })

    expect(onClose).not.toHaveBeenCalled()
  })
})
