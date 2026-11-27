/**
 * Tests for src/features/roles/dialogs/ManagePermissionsDialog.tsx
 *
 * WHY these tests?
 * ManagePermissionsDialog shows all available permissions grouped by resource
 * and pre-checks the ones already assigned to the role. These tests verify
 * the grouping, the pre-check initialisation, the disabled-Save guard when
 * nothing changed, the correct diff sent to PATCH /roles/{roleId}/permissions,
 * and that mutation errors appear inline without closing the dialog.
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import { ManagePermissionsDialog } from './ManagePermissionsDialog'
import type { ApiResponse, RoleResponse, PermissionResponse } from '@/types/api'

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

// Two resources with one permission each, plus a third unassigned permission
const PERM_PRODUCT_READ: PermissionResponse = { id: 1, resource: 'PRODUCT', action: 'READ' }
const PERM_PRODUCT_WRITE: PermissionResponse = { id: 2, resource: 'PRODUCT', action: 'WRITE' }
const PERM_ORDER_READ: PermissionResponse = { id: 3, resource: 'ORDER', action: 'READ' }

const ROLE_WITH_PERMS: RoleResponse = {
  id: 20,
  role_name: 'MANAGER',
  // Role currently has PRODUCT:READ and ORDER:READ
  permissions: [PERM_PRODUCT_READ, PERM_ORDER_READ],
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
  role?: RoleResponse | null
  onClose?: () => void
}

function renderDialog(opts: RenderOptions = {}): { onClose: ReturnType<typeof vi.fn> } {
  const onClose = opts.onClose ?? vi.fn()
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={qc}>
      <ManagePermissionsDialog
        open={true}
        onClose={onClose}
        role={opts.role !== undefined ? opts.role : ROLE_WITH_PERMS}
      />
    </QueryClientProvider>,
  )
  return { onClose }
}

// Handler that returns all permissions
function allPermissionsHandler() {
  return http.get(`${BASE}/permissions`, () =>
    HttpResponse.json(
      ok({
        content: [PERM_PRODUCT_READ, PERM_PRODUCT_WRITE, PERM_ORDER_READ],
        page: 0,
        size: 1000,
        totalElements: 3,
        totalPages: 1,
      }),
    ),
  )
}

// ---------------------------------------------------------------------------
// Grouping by resource
// ---------------------------------------------------------------------------

describe('ManagePermissionsDialog -- grouping by resource', () => {
  it('shows the PRODUCT resource group heading', async () => {
    server.use(allPermissionsHandler())
    renderDialog()

    await waitFor(() => {
      expect(screen.getByText('PRODUCT')).toBeInTheDocument()
    })
  })

  it('shows the ORDER resource group heading', async () => {
    server.use(allPermissionsHandler())
    renderDialog()

    await waitFor(() => {
      expect(screen.getByText('ORDER')).toBeInTheDocument()
    })
  })

  it('renders all permission checkboxes', async () => {
    server.use(allPermissionsHandler())
    renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/PRODUCT:READ/i)).toBeInTheDocument()
    })
    expect(screen.getByLabelText(/PRODUCT:WRITE/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/ORDER:READ/i)).toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// Checkbox initialisation
// ---------------------------------------------------------------------------

describe('ManagePermissionsDialog -- checkbox initialisation', () => {
  it('pre-checks permissions the role already has', async () => {
    server.use(allPermissionsHandler())
    renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/PRODUCT:READ/i)).toBeInTheDocument()
    })

    expect(screen.getByLabelText(/PRODUCT:READ/i)).toBeChecked()
    expect(screen.getByLabelText(/ORDER:READ/i)).toBeChecked()
  })

  it('leaves unchecked permissions the role does not have', async () => {
    server.use(allPermissionsHandler())
    renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/PRODUCT:WRITE/i)).toBeInTheDocument()
    })

    expect(screen.getByLabelText(/PRODUCT:WRITE/i)).not.toBeChecked()
  })
})

// ---------------------------------------------------------------------------
// Save button state
// ---------------------------------------------------------------------------

describe('ManagePermissionsDialog -- save button state', () => {
  it('disables Save when no checkboxes have changed', async () => {
    server.use(allPermissionsHandler())
    renderDialog()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument()
    })

    expect(screen.getByRole('button', { name: /save/i })).toBeDisabled()
  })

  it('enables Save after a checkbox is toggled', async () => {
    server.use(allPermissionsHandler())
    renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/PRODUCT:WRITE/i)).toBeInTheDocument()
    })

    await userEvent.click(screen.getByLabelText(/PRODUCT:WRITE/i))

    expect(screen.getByRole('button', { name: /save/i })).not.toBeDisabled()
  })
})

// ---------------------------------------------------------------------------
// Correct diff sent to the backend
// ---------------------------------------------------------------------------

describe('ManagePermissionsDialog -- diff computation', () => {
  it('sends add: [2] when PRODUCT:WRITE is newly checked', async () => {
    let capturedBody: unknown = null

    server.use(
      allPermissionsHandler(),
      http.patch(`${BASE}/roles/20/permissions`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(
          ok({ ...ROLE_WITH_PERMS, permissions: [PERM_PRODUCT_READ, PERM_PRODUCT_WRITE, PERM_ORDER_READ] }),
        )
      }),
    )

    renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/PRODUCT:WRITE/i)).toBeInTheDocument()
    })

    await userEvent.click(screen.getByLabelText(/PRODUCT:WRITE/i))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(capturedBody).toEqual({ add: [2] })
    })
  })

  it('sends remove: [1] when PRODUCT:READ is unchecked', async () => {
    let capturedBody: unknown = null

    server.use(
      allPermissionsHandler(),
      http.patch(`${BASE}/roles/20/permissions`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(
          ok({ ...ROLE_WITH_PERMS, permissions: [PERM_ORDER_READ] }),
        )
      }),
    )

    renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/PRODUCT:READ/i)).toBeInTheDocument()
    })

    // PRODUCT:READ is currently checked; uncheck it
    await userEvent.click(screen.getByLabelText(/PRODUCT:READ/i))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(capturedBody).toEqual({ remove: [1] })
    })
  })

  it('closes the dialog after a successful save', async () => {
    server.use(
      allPermissionsHandler(),
      http.patch(`${BASE}/roles/20/permissions`, () =>
        HttpResponse.json(
          ok({ ...ROLE_WITH_PERMS, permissions: [PERM_PRODUCT_READ, PERM_PRODUCT_WRITE, PERM_ORDER_READ] }),
        ),
      ),
    )

    const { onClose } = renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/PRODUCT:WRITE/i)).toBeInTheDocument()
    })

    await userEvent.click(screen.getByLabelText(/PRODUCT:WRITE/i))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce()
    })
  })
})

// ---------------------------------------------------------------------------
// Mutation error shown inline
// ---------------------------------------------------------------------------

describe('ManagePermissionsDialog -- mutation error', () => {
  it('shows the error message inline when the PATCH fails', async () => {
    server.use(
      allPermissionsHandler(),
      http.patch(`${BASE}/roles/20/permissions`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Permission assignment failed',
            data: {
              title: 'Business rule violation',
              status: 422,
              detail: 'Permission assignment failed',
              instance: '/api/v1/roles/20/permissions',
            },
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )

    const { onClose } = renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/PRODUCT:WRITE/i)).toBeInTheDocument()
    })

    await userEvent.click(screen.getByLabelText(/PRODUCT:WRITE/i))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(screen.getByText('Permission assignment failed')).toBeInTheDocument()
    })

    expect(onClose).not.toHaveBeenCalled()
  })
})
