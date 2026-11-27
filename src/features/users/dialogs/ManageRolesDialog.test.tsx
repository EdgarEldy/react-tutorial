/**
 * Tests for src/features/users/dialogs/ManageRolesDialog.tsx
 *
 * WHY these tests?
 * ManageRolesDialog is the checkbox interface for assigning roles to a user.
 * These tests verify that checkboxes are pre-checked from user.roles, that the
 * Save button is disabled when nothing has changed, that toggling a checkbox
 * sends the correct diff to PATCH /users/{id}/roles, and that mutation errors
 * are shown inline without closing the dialog.
 */

import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import { ManageRolesDialog } from './ManageRolesDialog'
import type { ApiResponse, RoleResponse } from '@/types/api'
import type { UserResponse } from '../types'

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

const ROLE_ADMIN: RoleResponse = { id: 1, role_name: 'ADMIN', permissions: [] }
const ROLE_MANAGER: RoleResponse = { id: 2, role_name: 'MANAGER', permissions: [] }
const ROLE_VIEWER: RoleResponse = { id: 3, role_name: 'VIEWER', permissions: [] }

const USER_WITH_ADMIN: UserResponse = {
  id: 10,
  first_name: 'Dave',
  last_name: 'Brown',
  username: 'dave',
  email: 'dave@example.com',
  enabled: true,
  account_locked: false,
  // User currently has ADMIN role
  roles: [ROLE_ADMIN],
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
  user?: UserResponse | null
  onClose?: () => void
}

function renderDialog(opts: RenderOptions = {}): { onClose: ReturnType<typeof vi.fn> } {
  const onClose = opts.onClose ?? vi.fn()
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  // useAllRoles is seeded via MSW; must set up handler before rendering
  render(
    <QueryClientProvider client={qc}>
      <ManageRolesDialog
        open={true}
        onClose={onClose}
        user={opts.user !== undefined ? opts.user : USER_WITH_ADMIN}
      />
    </QueryClientProvider>,
  )
  return { onClose }
}

// Handler that returns all three roles
function allRolesHandler() {
  return http.get(`${BASE}/roles`, () =>
    HttpResponse.json(
      ok({
        content: [ROLE_ADMIN, ROLE_MANAGER, ROLE_VIEWER],
        page: 0,
        size: 1000,
        totalElements: 3,
        totalPages: 1,
      }),
    ),
  )
}

// ---------------------------------------------------------------------------
// Checkbox initialisation
// ---------------------------------------------------------------------------

describe('ManageRolesDialog -- checkbox initialisation', () => {
  it('shows a checkbox for each available role', async () => {
    server.use(allRolesHandler())
    renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/ADMIN/i)).toBeInTheDocument()
    })
    expect(screen.getByLabelText(/MANAGER/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/VIEWER/i)).toBeInTheDocument()
  })

  it('pre-checks the checkbox for a role the user already has', async () => {
    server.use(allRolesHandler())
    renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/ADMIN/i)).toBeInTheDocument()
    })

    // ADMIN role is in user.roles, so its checkbox must be checked
    expect(screen.getByLabelText(/ADMIN/i)).toBeChecked()
  })

  it('leaves unchecked the checkboxes for roles the user does not have', async () => {
    server.use(allRolesHandler())
    renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/MANAGER/i)).toBeInTheDocument()
    })

    expect(screen.getByLabelText(/MANAGER/i)).not.toBeChecked()
    expect(screen.getByLabelText(/VIEWER/i)).not.toBeChecked()
  })
})

// ---------------------------------------------------------------------------
// Save disabled when nothing changed
// ---------------------------------------------------------------------------

describe('ManageRolesDialog -- save button state', () => {
  it('disables Save when no checkboxes have been toggled', async () => {
    server.use(allRolesHandler())
    renderDialog()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument()
    })

    expect(screen.getByRole('button', { name: /save/i })).toBeDisabled()
  })

  it('enables Save after a checkbox is toggled', async () => {
    server.use(allRolesHandler())
    renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/MANAGER/i)).toBeInTheDocument()
    })

    await userEvent.click(screen.getByLabelText(/MANAGER/i))

    expect(screen.getByRole('button', { name: /save/i })).not.toBeDisabled()
  })
})

// ---------------------------------------------------------------------------
// Correct diff sent to the backend
// ---------------------------------------------------------------------------

describe('ManageRolesDialog -- diff computation', () => {
  it('sends add: [2] when MANAGER is newly checked', async () => {
    let capturedBody: unknown = null

    server.use(
      allRolesHandler(),
      http.patch(`${BASE}/users/10/roles`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok({ ...USER_WITH_ADMIN, roles: [ROLE_ADMIN, ROLE_MANAGER] }))
      }),
    )

    renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/MANAGER/i)).toBeInTheDocument()
    })

    await userEvent.click(screen.getByLabelText(/MANAGER/i))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(capturedBody).toEqual({ add: [2] })
    })
  })

  it('sends remove: [1] when ADMIN is unchecked', async () => {
    let capturedBody: unknown = null

    server.use(
      allRolesHandler(),
      http.patch(`${BASE}/users/10/roles`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok({ ...USER_WITH_ADMIN, roles: [] }))
      }),
    )

    renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/ADMIN/i)).toBeInTheDocument()
    })

    // ADMIN is currently checked; uncheck it
    await userEvent.click(screen.getByLabelText(/ADMIN/i))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(capturedBody).toEqual({ remove: [1] })
    })
  })

  it('closes the dialog after a successful save', async () => {
    server.use(
      allRolesHandler(),
      http.patch(`${BASE}/users/10/roles`, () =>
        HttpResponse.json(ok({ ...USER_WITH_ADMIN, roles: [ROLE_ADMIN, ROLE_MANAGER] })),
      ),
    )

    const { onClose } = renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/MANAGER/i)).toBeInTheDocument()
    })

    await userEvent.click(screen.getByLabelText(/MANAGER/i))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledOnce()
    })
  })
})

// ---------------------------------------------------------------------------
// Mutation error shown inline
// ---------------------------------------------------------------------------

describe('ManageRolesDialog -- mutation error', () => {
  it('shows the error message inline when the PATCH fails', async () => {
    server.use(
      allRolesHandler(),
      http.patch(`${BASE}/users/10/roles`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Role assignment failed',
            data: {
              title: 'Business rule violation',
              status: 422,
              detail: 'Role assignment failed',
              instance: '/api/v1/users/10/roles',
            },
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )

    const { onClose } = renderDialog()

    await waitFor(() => {
      expect(screen.getByLabelText(/MANAGER/i)).toBeInTheDocument()
    })

    await userEvent.click(screen.getByLabelText(/MANAGER/i))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))

    await waitFor(() => {
      expect(screen.getByText('Role assignment failed')).toBeInTheDocument()
    })

    expect(onClose).not.toHaveBeenCalled()
  })
})
