/**
 * Tests for src/features/roles/api/roles.service.ts
 *
 * WHY these tests?
 * The roles service wraps every /api/v1/roles endpoint. These tests verify
 * (a) the correct HTTP method and URL are used for each function, (b) the
 * ApiResponse envelope is unwrapped before returning to the caller, (c) the
 * getAllRoles helper passes size=1000 to retrieve all roles in one call, and
 * (d) errors are propagated as AppError.
 */

import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import {
  getRoles,
  getAllRoles,
  createRole,
  updateRole,
  deleteRole,
  updateRolePermissions,
} from './roles.service'
import type { ApiResponse, PageResponse, RoleResponse } from '@/types/api'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

/** Sample RoleResponse. */
const ROLE: RoleResponse = {
  id: 1,
  role_name: 'ADMIN',
  permissions: [],
}

function rolesPage(items: RoleResponse[] = [ROLE]): PageResponse<RoleResponse> {
  return {
    content: items,
    page: 0,
    size: 10,
    totalElements: items.length,
    totalPages: 1,
  }
}

// ---------------------------------------------------------------------------
// MSW
// ---------------------------------------------------------------------------

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())

beforeEach(() => { localStorage.setItem('token', 'fake.jwt.token') })
afterEach(() => {
  server.resetHandlers()
  localStorage.removeItem('token')
})

// ---------------------------------------------------------------------------
// getRoles()
// ---------------------------------------------------------------------------

describe('getRoles()', () => {
  it('calls GET /roles and returns the unwrapped PageResponse', async () => {
    server.use(
      http.get(`${BASE}/roles`, () => HttpResponse.json(ok(rolesPage()))),
    )
    const result = await getRoles({ page: 0, size: 10 })
    expect(result.content).toHaveLength(1)
    expect(result.content[0].role_name).toBe('ADMIN')
  })

  it('forwards pagination params to the query string', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/roles`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok(rolesPage()))
      }),
    )
    await getRoles({ page: 1, size: 20, sort: 'role_name,asc' })
    expect(capturedUrl).toContain('page=1')
    expect(capturedUrl).toContain('size=20')
    expect(capturedUrl).toContain('sort=role_name')
  })

  it('propagates an AppError on 403', async () => {
    server.use(
      http.get(`${BASE}/roles`, () =>
        HttpResponse.json(
          { success: false, message: 'Forbidden', data: null, timestamp: '' },
          { status: 403 },
        ),
      ),
    )
    await expect(getRoles({ page: 0, size: 10 })).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    })
  })
})

// ---------------------------------------------------------------------------
// getAllRoles()
// ---------------------------------------------------------------------------

describe('getAllRoles()', () => {
  it('passes page=0 and size=1000 to retrieve all roles in one call', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/roles`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok(rolesPage([ROLE])))
      }),
    )
    await getAllRoles()
    expect(capturedUrl).toContain('page=0')
    expect(capturedUrl).toContain('size=1000')
  })

  it('returns a flat array of roles (content unwrapped from PageResponse)', async () => {
    const roles = [ROLE, { id: 2, role_name: 'MANAGER', permissions: [] }]
    server.use(
      http.get(`${BASE}/roles`, () =>
        HttpResponse.json(ok({ content: roles, page: 0, size: 1000, totalElements: 2, totalPages: 1 })),
      ),
    )
    const result = await getAllRoles()
    expect(result).toHaveLength(2)
    expect(result[0].role_name).toBe('ADMIN')
    expect(result[1].role_name).toBe('MANAGER')
  })
})

// ---------------------------------------------------------------------------
// createRole()
// ---------------------------------------------------------------------------

describe('createRole()', () => {
  it('calls POST /roles with the body and returns the created role', async () => {
    const created: RoleResponse = { id: 3, role_name: 'VIEWER', permissions: [] }
    let capturedBody: unknown
    server.use(
      http.post(`${BASE}/roles`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok(created))
      }),
    )
    const result = await createRole({ role_name: 'VIEWER' })
    expect(capturedBody).toEqual({ role_name: 'VIEWER' })
    expect(result.role_name).toBe('VIEWER')
    expect(result.id).toBe(3)
  })

  it('propagates an AppError with kind CONFLICT on 409', async () => {
    server.use(
      http.post(`${BASE}/roles`, () =>
        HttpResponse.json(
          { success: false, message: 'Role name already exists', data: null, timestamp: '' },
          { status: 409 },
        ),
      ),
    )
    await expect(createRole({ role_name: 'ADMIN' })).rejects.toMatchObject({
      kind: 'CONFLICT',
    })
  })
})

// ---------------------------------------------------------------------------
// updateRole()
// ---------------------------------------------------------------------------

describe('updateRole()', () => {
  it('calls PUT /roles/{id} with the body and returns the updated role', async () => {
    const updated: RoleResponse = { id: 1, role_name: 'SUPER_ADMIN', permissions: [] }
    server.use(
      http.put(`${BASE}/roles/1`, () => HttpResponse.json(ok(updated))),
    )
    const result = await updateRole(1, { role_name: 'SUPER_ADMIN' })
    expect(result.role_name).toBe('SUPER_ADMIN')
  })

  it('propagates an AppError with kind BUSINESS_RULE on 422', async () => {
    server.use(
      http.put(`${BASE}/roles/1`, () =>
        HttpResponse.json(
          { success: false, message: 'Role name is reserved', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    await expect(updateRole(1, { role_name: 'SYSTEM' })).rejects.toMatchObject({
      kind: 'BUSINESS_RULE',
    })
  })
})

// ---------------------------------------------------------------------------
// deleteRole()
// ---------------------------------------------------------------------------

describe('deleteRole()', () => {
  it('calls DELETE /roles/{id} and resolves to undefined', async () => {
    server.use(
      http.delete(`${BASE}/roles/1`, () => HttpResponse.json(ok(null))),
    )
    await expect(deleteRole(1)).resolves.toBeUndefined()
  })

  it('propagates an AppError with kind BUSINESS_RULE on 422', async () => {
    server.use(
      http.delete(`${BASE}/roles/1`, () =>
        HttpResponse.json(
          { success: false, message: 'Role is assigned to users', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )
    await expect(deleteRole(1)).rejects.toMatchObject({
      kind: 'BUSINESS_RULE',
      message: 'Role is assigned to users',
    })
  })
})

// ---------------------------------------------------------------------------
// updateRolePermissions()
// ---------------------------------------------------------------------------

describe('updateRolePermissions()', () => {
  it('calls PATCH /roles/{id}/permissions with the diff body and returns the updated role', async () => {
    const withPerm: RoleResponse = {
      id: 1,
      role_name: 'ADMIN',
      permissions: [{ id: 10, resource: 'PRODUCT', action: 'READ' }],
    }
    let capturedBody: unknown
    server.use(
      http.patch(`${BASE}/roles/1/permissions`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok(withPerm))
      }),
    )
    const result = await updateRolePermissions(1, { add: [10] })
    expect(capturedBody).toEqual({ add: [10] })
    expect(result.permissions).toHaveLength(1)
    expect(result.permissions[0].resource).toBe('PRODUCT')
  })

  it('propagates an AppError with kind VALIDATION on 400', async () => {
    server.use(
      http.patch(`${BASE}/roles/1/permissions`, () =>
        HttpResponse.json(
          { success: false, message: 'Validation failed', data: null, timestamp: '' },
          { status: 400 },
        ),
      ),
    )
    await expect(updateRolePermissions(1, {})).rejects.toMatchObject({
      kind: 'VALIDATION',
    })
  })
})
