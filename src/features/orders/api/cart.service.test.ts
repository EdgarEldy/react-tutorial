import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ApiResponse } from '@/types/api'
import type { CartResponse } from '../types'
import { addItem, clearCart, getCart, removeItem, updateItem } from './cart.service'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const CART: CartResponse = {
  id: 1,
  items: [{
    id: 3,
    product_id: 10,
    product_name: 'Laptop',
    unit_price: 125,
    quantity: 2,
    subtotal: 250,
  }],
  total: 250,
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

describe('cart service', () => {
  it('gets the authenticated cart and unwraps it', async () => {
    server.use(http.get(`${BASE}/cart`, () => HttpResponse.json(ok(CART))))
    await expect(getCart()).resolves.toMatchObject({ id: 1, total: 250 })
  })

  it('adds an item with the product and quantity body', async () => {
    let body: unknown
    server.use(http.post(`${BASE}/cart/items`, async ({ request }) => {
      body = await request.json()
      return HttpResponse.json(ok(CART), { status: 201 })
    }))

    await expect(addItem({ product_id: 10, quantity: 2 })).resolves.toMatchObject({ total: 250 })
    expect(body).toEqual({ product_id: 10, quantity: 2 })
  })

  it('updates a cart item quantity', async () => {
    let body: unknown
    server.use(http.patch(`${BASE}/cart/items/3`, async ({ request }) => {
      body = await request.json()
      return HttpResponse.json(ok({ ...CART, total: 375 }))
    }))

    await expect(updateItem(3, { quantity: 3 })).resolves.toMatchObject({ total: 375 })
    expect(body).toEqual({ quantity: 3 })
  })

  it('removes one cart item', async () => {
    server.use(http.delete(`${BASE}/cart/items/3`, () =>
      HttpResponse.json(ok({ ...CART, items: [], total: 0 })),
    ))
    await expect(removeItem(3)).resolves.toMatchObject({ items: [], total: 0 })
  })

  it('clears the cart and returns the empty cart', async () => {
    server.use(http.delete(`${BASE}/cart`, () =>
      HttpResponse.json(ok({ id: 1, items: [], total: 0 })),
    ))
    await expect(clearCart()).resolves.toEqual({ id: 1, items: [], total: 0 })
  })

  it('propagates cart AppErrors', async () => {
    server.use(http.get(`${BASE}/cart`, () => HttpResponse.json(
      { success: false, message: 'Cart unavailable', data: null, timestamp: '' },
      { status: 500 },
    )))
    await expect(getCart()).rejects.toMatchObject({ kind: 'SERVER', status: 500 })
  })
})
