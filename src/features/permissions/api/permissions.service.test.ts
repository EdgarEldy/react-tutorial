/**
 * Tests for src/features/permissions/api/permissions.service.ts
 *
 * WHY these tests?
 * The permissions service wraps every /api/v1/permissions endpoint. These
 * tests verify (a) the correct HTTP method and URL are used, (b) the
 * ApiResponse envelope is unwrapped, (c) getAllPermissions passes size=1000
 * to retrieve all permissions in one call, and (d) errors are propagated
 * as AppError -- especially the 422 when deleting a permission still in use.
 */

import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from 'vitest'
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

import {
  getPermissions,
  getAllPermissions,
  createPermission,
  deletePermission,
} from './permissions.service'
import type { ApiResponse, PageResponse, PermissionResponse } from '@/types/api'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const PERM: PermissionResponse = { id: 1, resource: 'PRODUCT', action: 'READ' }

function permsPage(items: PermissionResponse[] = [PERM]): PageResponse<PermissionResponse> {
  return {
    content: items,
    page: 0,
    size: 20,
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
// getPermissions()
// ---------------------------------------------------------------------------

describe('getPermissions()', () => {
  it('calls GET /permissions and returns the unwrapped PageResponse', async () => {
    server.use(
      http.get(`${BASE}/permissions`, () => HttpResponse.json(ok(permsPage()))),
    )
    const result = await getPermissions({ page: 0, size: 20 })
    expect(result.content).toHaveLength(1)
    expect(result.content[0].resource).toBe('PRODUCT')
    expect(result.content[0].action).toBe('READ')
  })

  it('forwards pagination params to the query string', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/permissions`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok(permsPage()))
      }),
    )
    await getPermissions({ page: 1, size: 50, sort: 'resource,asc' })
    expect(capturedUrl).toContain('page=1')
    expect(capturedUrl).toContain('size=50')
    expect(capturedUrl).toContain('sort=resource')
  })

  it('propagates an AppError on 403', async () => {
    server.use(
      http.get(`${BASE}/permissions`, () =>
        HttpResponse.json(
          { success: false, message: 'Forbidden', data: null, timestamp: '' },
          { status: 403 },
        ),
      ),
    )
    await expect(getPermissions({ page: 0, size: 20 })).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    })
  })
})

// ---------------------------------------------------------------------------
// getAllPermissions()
// ---------------------------------------------------------------------------

describe('getAllPermissions()', () => {
  it('passes page=0 and size=1000 to retrieve all permissions in one call', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/permissions`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok(permsPage([PERM])))
      }),
    )
    await getAllPermissions()
    expect(capturedUrl).toContain('page=0')
    expect(capturedUrl).toContain('size=1000')
  })

  it('returns a flat PermissionResponse[] (content unwrapped from PageResponse)', async () => {
    const perms = [PERM, { id: 2, resource: 'PRODUCT', action: 'WRITE' }]
    server.use(
      http.get(`${BASE}/permissions`, () =>
        HttpResponse.json(
          ok({ content: perms, page: 0, size: 1000, totalElements: 2, totalPages: 1 }),
        ),
      ),
    )
    const result = await getAllPermissions()
    expect(result).toHaveLength(2)
    expect(result[0].resource).toBe('PRODUCT')
    expect(result[1].action).toBe('WRITE')
  })
})

// ---------------------------------------------------------------------------
// createPermission()
// ---------------------------------------------------------------------------

describe('createPermission()', () => {
  it('calls POST /permissions with the body and returns the created permission', async () => {
    const created: PermissionResponse = { id: 5, resource: 'ORDER', action: 'READ' }
    let capturedBody: unknown
    server.use(
      http.post(`${BASE}/permissions`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok(created))
      }),
    )
    const result = await createPermission({ resource: 'ORDER', action: 'READ' })
    expect(capturedBody).toEqual({ resource: 'ORDER', action: 'READ' })
    expect(result.id).toBe(5)
    expect(result.resource).toBe('ORDER')
    expect(result.action).toBe('READ')
  })

  it('propagates an AppError with kind CONFLICT on 409', async () => {
    server.use(
      http.post(`${BASE}/permissions`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Permission already exists',
            data: null,
            timestamp: '',
          },
          { status: 409 },
        ),
      ),
    )
    await expect(
      createPermission({ resource: 'PRODUCT', action: 'READ' }),
    ).rejects.toMatchObject({ kind: 'CONFLICT' })
  })
})

// ---------------------------------------------------------------------------
// deletePermission()
// ---------------------------------------------------------------------------

describe('deletePermission()', () => {
  it('calls DELETE /permissions/{id} and resolves to undefined', async () => {
    server.use(
      http.delete(`${BASE}/permissions/1`, () => HttpResponse.json(ok(null))),
    )
    await expect(deletePermission(1)).resolves.toBeUndefined()
  })

  it('propagates an AppError with kind BUSINESS_RULE on 422', async () => {
    server.use(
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
    await expect(deletePermission(1)).rejects.toMatchObject({
      kind: 'BUSINESS_RULE',
      message: 'Permission is assigned to roles',
    })
  })
})
