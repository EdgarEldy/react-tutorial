import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { OrderResponse } from '../types'
import { checkout, deleteOrder, getOrder, getOrders, updateOrder, updateStatus } from './orders.service'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const ORDER: OrderResponse = {
  id: 9,
  order_number: 'ORD-9',
  status: 'PENDING',
  customer: { id: 1, first_name: 'Ada', last_name: 'Lovelace', telephone: '+44 1234 567890', email: 'ada@example.com', address: 'London' },
  product: { id: 10, product_name: 'Laptop', unit_price: 125, description: 'Portable', active: true, category_id: 1, category_name: 'Computers', images: [] },
  quantity: 2,
  total_amount: 250,
  items: [{ id: 1, product_id: 10, product_name: 'Laptop', unit_price: 125, quantity: 2, subtotal: 250 }],
}

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
beforeEach(() => localStorage.setItem('token', 'fake.jwt.token'))
afterEach(() => {
  server.resetHandlers()
  localStorage.removeItem('token')
})

describe('orders service', () => {
  it('gets a flat paginated collection and sends pagination and filters', async () => {
    let url = ''
    server.use(http.get(`${BASE}/orders`, ({ request }) => {
      url = request.url
      const page: PageResponse<OrderResponse> = { content: [ORDER], page: 1, size: 5, totalElements: 1, totalPages: 1 }
      return HttpResponse.json(ok(page))
    }))
    const result = await getOrders({ page: 1, size: 5, sort: 'id,desc', customerId: 1, productId: 10 })
    expect(url).toContain('page=1')
    expect(url).toContain('size=5')
    expect(url).toContain('customerId=1')
    expect(url).toContain('productId=10')
    expect(result.content[0]).toMatchObject({ id: 9, order_number: 'ORD-9' })
  })

  it('omits undefined filters', async () => {
    let url = ''
    server.use(http.get(`${BASE}/orders`, ({ request }) => {
      url = request.url
      return HttpResponse.json(ok({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }))
    }))
    await getOrders({ page: 0, size: 10 })
    expect(url).not.toContain('customerId')
    expect(url).not.toContain('productId')
  })

  it('gets one order with embedded customer and product', async () => {
    server.use(http.get(`${BASE}/orders/9`, () => HttpResponse.json(ok(ORDER))))
    await expect(getOrder(9)).resolves.toMatchObject({
      order_number: 'ORD-9',
      customer: { first_name: 'Ada' },
      product: { product_name: 'Laptop' },
      total_amount: 250,
    })
  })

  it('checks out with no request body', async () => {
    let requestBody: string | undefined
    server.use(http.post(`${BASE}/orders`, async ({ request }) => {
      requestBody = await request.text()
      return HttpResponse.json(ok({ ...ORDER, id: 12, total_amount: 300 }), { status: 201 })
    }))
    await expect(checkout()).resolves.toMatchObject({ id: 12, total_amount: 300 })
    expect(requestBody).toBe('')
  })

  it('directly updates an order', async () => {
    let body: unknown
    server.use(http.put(`${BASE}/orders/9`, async ({ request }) => {
      body = await request.json()
      return HttpResponse.json(ok({ ...ORDER, quantity: 4, total_amount: 500 }))
    }))
    await expect(updateOrder(9, { customer_id: 1, product_id: 10, quantity: 4 }))
      .resolves.toMatchObject({ quantity: 4, total_amount: 500 })
    expect(body).toEqual({ customer_id: 1, product_id: 10, quantity: 4 })
  })

  it('updates order status', async () => {
    let body: unknown
    server.use(http.patch(`${BASE}/orders/9/status`, async ({ request }) => {
      body = await request.json()
      return HttpResponse.json(ok({ ...ORDER, status: 'CONFIRMED' }))
    }))
    await expect(updateStatus(9, { status: 'CONFIRMED' }))
      .resolves.toMatchObject({ status: 'CONFIRMED' })
    expect(body).toEqual({ status: 'CONFIRMED' })
  })

  it('deletes an order and resolves to undefined', async () => {
    server.use(http.delete(`${BASE}/orders/9`, () => HttpResponse.json(ok(null))))
    await expect(deleteOrder(9)).resolves.toBeUndefined()
  })

  it('propagates 404 for a missing order', async () => {
    server.use(http.get(`${BASE}/orders/999`, () => HttpResponse.json(
      { success: false, message: 'Order not found', data: null, timestamp: '' },
      { status: 404 },
    )))
    await expect(getOrder(999)).rejects.toMatchObject({ kind: 'NOT_FOUND', status: 404 })
  })
})
