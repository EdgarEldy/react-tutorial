/**
 * Tests for src/features/products/api/products.service.ts
 *
 * WHY these tests?
 * The product service owns pagination, filters, unwrapping, and AppError
 * propagation across public and administrator product endpoints.
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import {
  createProduct,
  deleteProduct,
  getProduct,
  getProducts,
  updateProduct,
} from './products.service'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { ProductResponse } from '../types'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const PRODUCT: ProductResponse = {
  id: 1,
  product_name: 'Wireless Mouse',
  unit_price: 29.99,
  description: 'Compact mouse',
  active: true,
  category_id: 2,
  category_name: 'Accessories',
  images: [],
}

function productPage(items: ProductResponse[] = [PRODUCT]): PageResponse<ProductResponse> {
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

describe('getProducts()', () => {
  it('forwards pagination and non-empty filters and unwraps the page', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/products`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok(productPage()))
      }),
    )

    const result = await getProducts({
      page: 2,
      size: 20,
      sort: 'unitPrice,asc',
      categoryId: 2,
      productName: ' Mouse ',
      minPrice: 10,
      maxPrice: 50,
    })

    expect(capturedUrl).toContain('page=2')
    expect(capturedUrl).toContain('size=20')
    expect(capturedUrl).toContain('sort=unitPrice')
    expect(capturedUrl).toContain('categoryId=2')
    expect(capturedUrl).toContain('productName=Mouse')
    expect(capturedUrl).toContain('minPrice=10')
    expect(capturedUrl).toContain('maxPrice=50')
    expect(result.content[0].product_name).toBe('Wireless Mouse')
  })

  it('omits empty filters from the request', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/products`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok(productPage()))
      }),
    )

    await getProducts({
      page: 0,
      size: 10,
      categoryId: undefined,
      productName: '   ',
      minPrice: undefined,
      maxPrice: undefined,
    })

    expect(capturedUrl).not.toContain('categoryId')
    expect(capturedUrl).not.toContain('productName')
    expect(capturedUrl).not.toContain('minPrice')
    expect(capturedUrl).not.toContain('maxPrice')
  })
})

describe('getProduct()', () => {
  it('gets one product by id and unwraps the detail', async () => {
    server.use(
      http.get(`${BASE}/products/1`, () => HttpResponse.json(ok(PRODUCT))),
    )

    const result = await getProduct(1)

    expect(result.id).toBe(1)
    expect(result.product_name).toBe('Wireless Mouse')
  })

  it('propagates NOT_FOUND on 404', async () => {
    server.use(
      http.get(`${BASE}/products/999`, () =>
        HttpResponse.json(
          { success: false, message: 'Product not found', data: null, timestamp: '' },
          { status: 404 },
        ),
      ),
    )

    await expect(getProduct(999)).rejects.toMatchObject({
      kind: 'NOT_FOUND',
      status: 404,
    })
  })
})

describe('product mutations', () => {
  it('creates a product with the request body', async () => {
    const body = {
      category_id: 2,
      product_name: 'Keyboard',
      unit_price: 49.99,
      description: 'Mechanical keyboard',
    }
    let capturedBody: unknown
    server.use(
      http.post(`${BASE}/products`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok({ ...PRODUCT, id: 3, ...body }), { status: 201 })
      }),
    )

    const result = await createProduct(body)

    expect(capturedBody).toEqual(body)
    expect(result.product_name).toBe('Keyboard')
  })

  it('updates a product and unwraps the response', async () => {
    const body = {
      category_id: 2,
      product_name: 'Updated Mouse',
      unit_price: 34.99,
    }
    let capturedBody: unknown
    server.use(
      http.put(`${BASE}/products/1`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok({ ...PRODUCT, ...body }))
      }),
    )

    const result = await updateProduct(1, body)

    expect(capturedBody).toEqual(body)
    expect(result.product_name).toBe('Updated Mouse')
  })

  it('maps update 409 to CONFLICT AppError', async () => {
    server.use(
      http.put(`${BASE}/products/1`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Product changed elsewhere',
            data: {
              title: 'Conflict',
              status: 409,
              detail: 'Product changed elsewhere',
              instance: '/api/v1/products/1',
            },
            timestamp: '',
          },
          { status: 409 },
        ),
      ),
    )

    await expect(updateProduct(1, {
      category_id: 2,
      product_name: 'Wireless Mouse',
      unit_price: 29.99,
    })).rejects.toMatchObject({
      kind: 'CONFLICT',
      status: 409,
      message: 'Product changed elsewhere',
    })
  })

  it('deletes a product and resolves to undefined', async () => {
    server.use(
      http.delete(`${BASE}/products/1`, () => HttpResponse.json(ok(null))),
    )

    await expect(deleteProduct(1)).resolves.toBeUndefined()
  })
})
