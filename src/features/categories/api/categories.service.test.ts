/**
 * Tests for src/features/categories/api/categories.service.ts
 *
 * WHY these tests?
 * The categories service unwraps public and authenticated category endpoints.
 * These tests verify pagination parameters, flat collection mapping, CRUD
 * payloads, public read headers, and BUSINESS_RULE propagation for 422 responses.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import {
  createCategory,
  deleteCategory,
  getAllCategories,
  getCategories,
  getCategory,
  updateCategory,
} from './categories.service'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { CategoryResponse } from '../types'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const CATEGORY: CategoryResponse = {
  id: 1,
  category_name: 'Electronics',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  products: [],
}

function categoriesPage(items: CategoryResponse[] = [CATEGORY]): PageResponse<CategoryResponse> {
  return {
    content: items,
    page: 0,
    size: 10,
    totalElements: items.length,
    totalPages: 1,
  }
}

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())
beforeEach(() => {
  localStorage.setItem('token', 'fake.jwt.token')
})
afterEach(() => {
  server.resetHandlers()
  localStorage.removeItem('token')
})

describe('getCategories()', () => {
  it('forwards pagination params and returns the unwrapped page', async () => {
    let capturedUrl = ''
    let authorization: string | null = null
    server.use(
      http.get(`${BASE}/categories`, ({ request }) => {
        capturedUrl = request.url
        authorization = request.headers.get('authorization')
        return HttpResponse.json(ok(categoriesPage()))
      }),
    )

    const result = await getCategories({ page: 1, size: 20, sort: 'category_name,asc' })

    expect(capturedUrl).toContain('page=1')
    expect(capturedUrl).toContain('size=20')
    expect(capturedUrl).toContain('sort=category_name')
    expect(authorization).toBeNull()
    expect(result.content[0].category_name).toBe('Electronics')
  })
})

describe('getCategory()', () => {
  it('gets one category by id and returns the unwrapped detail', async () => {
    server.use(
      http.get(`${BASE}/categories/1`, () => HttpResponse.json(ok(CATEGORY))),
    )

    const result = await getCategory(1)

    expect(result.id).toBe(1)
    expect(result.category_name).toBe('Electronics')
  })

  it('propagates an AppError on 404', async () => {
    server.use(
      http.get(`${BASE}/categories/999`, () =>
        HttpResponse.json(
          { success: false, message: 'Category not found', data: null, timestamp: '' },
          { status: 404 },
        ),
      ),
    )

    await expect(getCategory(999)).rejects.toMatchObject({
      kind: 'NOT_FOUND',
      status: 404,
    })
  })
})

describe('getAllCategories()', () => {
  it('passes page=0 and size=1000 and returns the flat content array', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/categories`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok({
          content: [CATEGORY, { ...CATEGORY, id: 2, category_name: 'Books' }],
          page: 0,
          size: 1000,
          totalElements: 2,
          totalPages: 1,
        }))
      }),
    )

    const result = await getAllCategories()

    expect(capturedUrl).toContain('page=0')
    expect(capturedUrl).toContain('size=1000')
    expect(Array.isArray(result)).toBe(true)
    expect(result).toHaveLength(2)
  })
})

describe('createCategory()', () => {
  it('posts the category name and returns the created category', async () => {
    const created = { ...CATEGORY, id: 3, category_name: 'Home' }
    let capturedBody: unknown
    server.use(
      http.post(`${BASE}/categories`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok(created), { status: 201 })
      }),
    )

    const result = await createCategory({ category_name: 'Home' })

    expect(capturedBody).toEqual({ category_name: 'Home' })
    expect(result.id).toBe(3)
  })
})

describe('updateCategory()', () => {
  it('puts the category name and returns the updated category', async () => {
    const updated = { ...CATEGORY, category_name: 'Computers' }
    let capturedBody: unknown
    server.use(
      http.put(`${BASE}/categories/1`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok(updated))
      }),
    )

    const result = await updateCategory(1, { category_name: 'Computers' })

    expect(capturedBody).toEqual({ category_name: 'Computers' })
    expect(result.category_name).toBe('Computers')
  })
})

describe('deleteCategory()', () => {
  it('deletes one category and resolves to undefined', async () => {
    server.use(
      http.delete(`${BASE}/categories/1`, () => HttpResponse.json(ok(null))),
    )

    await expect(deleteCategory(1)).resolves.toBeUndefined()
  })

  it('propagates AppError kind BUSINESS_RULE on 422', async () => {
    server.use(
      http.delete(`${BASE}/categories/1`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Category still has products',
            data: null,
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )

    await expect(deleteCategory(1)).rejects.toMatchObject({
      kind: 'BUSINESS_RULE',
      status: 422,
      message: 'Category still has products',
    })
  })
})
