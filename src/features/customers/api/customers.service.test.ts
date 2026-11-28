import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import { create, getAll, getById, getOrders, remove, update } from './customers.service'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { CustomerRequest, CustomerResponse, OrderResponse } from '../types'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const CUSTOMER: CustomerResponse = {
  id: 1,
  first_name: 'Ada',
  last_name: 'Lovelace',
  telephone: '+44 1234 567890',
  email: 'ada@example.com',
  address: 'London',
  products: [],
  total: 0,
}

function customerPage(items: CustomerResponse[] = [CUSTOMER]): PageResponse<CustomerResponse> {
  return {
    content: items,
    page: 0,
    size: 10,
    totalElements: items.length,
    totalPages: 1,
  }
}

const ORDER: OrderResponse = {
  id: 9,
  order_number: 'ORD-9',
  status: 'CONFIRMED',
  customer: {
    id: 1,
    first_name: 'Ada',
    last_name: 'Lovelace',
    telephone: '+44 1234 567890',
    email: 'ada@example.com',
    address: 'London',
  },
  product: {
    id: 10,
    product_name: 'Laptop',
    unit_price: 100,
    description: 'Portable computer',
    active: true,
    category_id: 1,
    category_name: 'Computers',
    images: [],
  },
  quantity: 2,
  total_amount: 200,
  items: [],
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

describe('getAll()', () => {
  it('sends pagination and search params and returns the unwrapped page', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/customers`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok(customerPage()))
      }),
    )

    const result = await getAll({ page: 1, size: 5, sort: 'last_name,asc', search: 'Ada' })

    expect(capturedUrl).toContain('page=1')
    expect(capturedUrl).toContain('size=5')
    expect(capturedUrl).toContain('sort=last_name')
    expect(capturedUrl).toContain('search=Ada')
    expect(result.content[0].email).toBe('ada@example.com')
  })

  it('omits blank search and forwards no search param', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/customers`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok(customerPage([])))
      }),
    )

    await getAll({ page: 0, size: 10, search: '   ' })

    expect(capturedUrl).not.toContain('search=')
  })
})

describe('getById()', () => {
  it('gets one customer and returns the unwrapped detail', async () => {
    server.use(
      http.get(`${BASE}/customers/1`, () => HttpResponse.json(ok(CUSTOMER))),
    )

    const result = await getById(1)

    expect(result).toMatchObject({ id: 1, first_name: 'Ada', last_name: 'Lovelace' })
  })
})

describe('getOrders()', () => {
  it('sends customer id and pagination params', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/customers/1/orders`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok({
          content: [ORDER],
          page: 2,
          size: 5,
          totalElements: 1,
          totalPages: 1,
        }))
      }),
    )

    const result = await getOrders(1, { page: 2, size: 5, sort: 'id,desc' })

    expect(capturedUrl).toContain('page=2')
    expect(capturedUrl).toContain('size=5')
    expect(capturedUrl).toContain('sort=id')
    expect(result.content[0].order_number).toBe('ORD-9')
  })

  it('propagates AppError on 404', async () => {
    server.use(
      http.get(`${BASE}/customers/999/orders`, () =>
        HttpResponse.json(
          { success: false, message: 'Customer not found', data: null, timestamp: '' },
          { status: 404 },
        ),
      ),
    )

    await expect(getOrders(999, { page: 0, size: 10 })).rejects.toMatchObject({
      kind: 'NOT_FOUND',
      status: 404,
    })
  })
})

describe('customer mutations', () => {
  const body: CustomerRequest = {
    first_name: 'Ada',
    last_name: 'Lovelace',
    telephone: '+44 1234 567890',
    email: 'ada@example.com',
    address: 'London',
  }

  it('creates a customer and returns the created customer', async () => {
    let capturedBody: unknown
    server.use(
      http.post(`${BASE}/customers`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok({ ...CUSTOMER, id: 2 }), { status: 201 })
      }),
    )

    const result = await create(body)

    expect(capturedBody).toEqual(body)
    expect(result.id).toBe(2)
  })

  it('updates a customer and returns the updated customer', async () => {
    let capturedBody: unknown
    server.use(
      http.put(`${BASE}/customers/1`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(ok({ ...CUSTOMER, address: 'Oxford' }))
      }),
    )

    const result = await update(1, { ...body, address: 'Oxford' })

    expect(capturedBody).toMatchObject({ address: 'Oxford' })
    expect(result.address).toBe('Oxford')
  })

  it('deletes a customer and resolves to undefined', async () => {
    server.use(
      http.delete(`${BASE}/customers/1`, () => HttpResponse.json(ok(null))),
    )

    await expect(remove(1)).resolves.toBeUndefined()
  })

  it('propagates a duplicate email AppError on 422', async () => {
    server.use(
      http.post(`${BASE}/customers`, () =>
        HttpResponse.json(
          { success: false, message: 'Email already exists', data: null, timestamp: '' },
          { status: 422 },
        ),
      ),
    )

    await expect(create(body)).rejects.toMatchObject({
      kind: 'BUSINESS_RULE',
      status: 422,
      message: 'Email already exists',
    })
  })
})
