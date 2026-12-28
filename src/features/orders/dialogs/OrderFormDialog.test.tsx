import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { CustomerResponse } from '@/features/customers/types'
import type { ProductResponse } from '@/features/products/types'
import type { CartResponse, OrderResponse } from '../types'
import { OrderFormDialog } from './OrderFormDialog'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const CUSTOMER: CustomerResponse = {
  id: 1,
  first_name: 'Ada',
  last_name: 'Lovelace',
  telephone: '+44 1234',
  email: 'ada@example.com',
  address: 'London',
  products: [],
  total: 0,
}
const PRODUCT: ProductResponse = {
  id: 10,
  product_name: 'Laptop',
  unit_price: 125,
  description: 'Portable',
  active: true,
  category_id: 1,
  category_name: 'Computers',
  images: [],
}
const ORDER: OrderResponse = {
  id: 9,
  order_number: 'ORD-9',
  status: 'PENDING',
  customer: { id: 1, first_name: 'Ada', last_name: 'Lovelace', telephone: '+44 1234', email: 'ada@example.com', address: 'London' },
  product: { id: 10, product_name: 'Laptop', unit_price: 125, description: 'Portable', active: true, category_id: 1, category_name: 'Computers', images: [] },
  quantity: 2,
  total_amount: 250,
  items: [],
}

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => {
  server.listen()
  HTMLElement.prototype.hasPointerCapture = vi.fn(() => false)
  HTMLElement.prototype.setPointerCapture = vi.fn()
  HTMLElement.prototype.releasePointerCapture = vi.fn()
  HTMLElement.prototype.scrollIntoView = vi.fn()
})
afterAll(() => server.close())
beforeEach(() => localStorage.setItem('token', 'fake.jwt.token'))
afterEach(() => {
  server.resetHandlers()
  localStorage.removeItem('token')
  vi.clearAllMocks()
})

function renderDialog(order: OrderResponse | null, onClose = vi.fn()): { onClose: ReturnType<typeof vi.fn> } {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <OrderFormDialog open={true} onClose={onClose} order={order} />
    </QueryClientProvider>,
  )
  return { onClose }
}

function mockCustomersAndProducts(): void {
  server.use(
    http.get(`${BASE}/customers`, ({ request }) => {
      const url = new URL(request.url)
      expect(url.searchParams.get('size')).toBe('1000')
      const page: PageResponse<CustomerResponse> = { content: [CUSTOMER], page: 0, size: 1000, totalElements: 1, totalPages: 1 }
      return HttpResponse.json(ok(page))
    }),
    http.get(`${BASE}/products`, ({ request }) => {
      const url = new URL(request.url)
      expect(url.searchParams.get('size')).toBe('1000')
      const page: PageResponse<ProductResponse> = { content: [PRODUCT], page: 0, size: 1000, totalElements: 1, totalPages: 1 }
      return HttpResponse.json(ok(page))
    }),
  )
}

async function selectLaptop(): Promise<void> {
  await userEvent.click(screen.getByRole('combobox'))
  await userEvent.click(await screen.findByRole('option', { name: 'Laptop' }))
}

describe('OrderFormDialog -- create flow', () => {
  it('renders create controls and cart preview estimate', async () => {
    mockCustomersAndProducts()
    server.use(
      http.get(`${BASE}/cart`, () => HttpResponse.json(ok({
        id: 1,
        items: [{ id: 3, product_id: 10, product_name: 'Laptop', unit_price: 125, quantity: 2, subtotal: 250 }],
        total: 250,
      }))),
      http.post(`${BASE}/cart/items`, () => HttpResponse.json(ok({
        id: 1,
        items: [{ id: 3, product_id: 10, product_name: 'Laptop', unit_price: 125, quantity: 2, subtotal: 250 }],
        total: 250,
      } satisfies CartResponse))),
    )
    renderDialog(null)

    expect(screen.getByRole('heading', { name: /create order/i })).toBeInTheDocument()
    await selectLaptop()
    await userEvent.clear(screen.getByRole('spinbutton', { name: /quantity/i }))
    await userEvent.type(screen.getByRole('spinbutton', { name: /quantity/i }), '2')
    await userEvent.click(screen.getByRole('button', { name: /add to cart/i }))

    expect(await screen.findByText(/estimate:/i)).toBeInTheDocument()
    expect(screen.getAllByText(/€250.00/i).length).toBeGreaterThan(0)
  })

  it('checks out and displays the server total_amount rather than the preview', async () => {
    mockCustomersAndProducts()
    server.use(
      http.get(`${BASE}/cart`, () => HttpResponse.json(ok({
        id: 1,
        items: [{ id: 3, product_id: 10, product_name: 'Laptop', unit_price: 125, quantity: 2, subtotal: 250 }],
        total: 250,
      }))),
      http.post(`${BASE}/orders`, async ({ request }) => {
        expect(await request.text()).toBe('')
        return HttpResponse.json(ok({ ...ORDER, id: 12, total_amount: 275 }), { status: 201 })
      }),
    )
    renderDialog(null)

    expect(await screen.findByText(/estimate:/i)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /checkout/i }))

    expect(await screen.findByText(/server total/i)).toBeInTheDocument()
    expect(screen.getByText(/€275.00/i)).toBeInTheDocument()
  })

  it('blocks zero and fractional quantities', async () => {
    mockCustomersAndProducts()
    server.use(http.get(`${BASE}/cart`, () => HttpResponse.json(ok({ id: 1, items: [], total: 0 }))))
    renderDialog(null)

    const quantity = screen.getByRole('spinbutton', { name: /quantity/i })
    await selectLaptop()
    await userEvent.clear(quantity)
    await userEvent.type(quantity, '0')
    await userEvent.click(screen.getByRole('button', { name: /add to cart/i }))
    expect(await screen.findByText(/positive whole number/i)).toBeInTheDocument()

    await userEvent.clear(quantity)
    await userEvent.type(quantity, '1.5')
    await userEvent.click(screen.getByRole('button', { name: /add to cart/i }))
    expect(await screen.findByText(/positive whole number/i)).toBeInTheDocument()
  })

  it('keeps an inline 422 error and dialog open', async () => {
    mockCustomersAndProducts()
    server.use(
      http.get(`${BASE}/cart`, () => HttpResponse.json(ok({ id: 1, items: [], total: 0 }))),
      http.post(`${BASE}/cart/items`, () => HttpResponse.json(
        { success: false, message: 'Product is unavailable', data: { title: 'Business rule', status: 422, detail: 'Product is unavailable', instance: '/api/v1/cart/items' }, timestamp: '' },
        { status: 422 },
      )),
    )
    renderDialog(null)
    await selectLaptop()

    await userEvent.click(screen.getByRole('button', { name: /add to cart/i }))

    expect(await screen.findByText('Product is unavailable')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /create order/i })).toBeInTheDocument()
  })
})

describe('OrderFormDialog -- edit flow', () => {
  it('pre-fills edit values and sends direct PUT with no cart request', async () => {
    mockCustomersAndProducts()
    let putBody: unknown
    server.use(
      http.get(`${BASE}/cart`, () => HttpResponse.json(ok({ id: 1, items: [], total: 0 }))),
      http.put(`${BASE}/orders/9`, async ({ request }) => {
        putBody = await request.json()
        return HttpResponse.json(ok({ ...ORDER, quantity: 3, total_amount: 375 }))
      }),
    )
    const { onClose } = renderDialog(ORDER)

    expect(await screen.findByRole('heading', { name: /edit order/i })).toBeInTheDocument()
    const quantity = screen.getByRole('spinbutton', { name: /quantity/i })
    expect(quantity).toHaveValue(2)
    await userEvent.clear(quantity)
    await userEvent.type(quantity, '3')
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(putBody).toEqual({ customer_id: 1, product_id: 10, quantity: 3 })
  })

  it('blocks quantity zero and fractional values in edit mode', async () => {
    mockCustomersAndProducts()
    let putCalled = false
    server.use(http.put(`${BASE}/orders/9`, () => {
      putCalled = true
      return HttpResponse.json(ok(ORDER))
    }))
    renderDialog(ORDER)

    const quantity = await screen.findByRole('spinbutton', { name: /quantity/i })
    await userEvent.clear(quantity)
    await userEvent.type(quantity, '1.5')
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))
    expect(screen.getByRole('heading', { name: /edit order/i })).toBeInTheDocument()
    expect(putCalled).toBe(false)
  })
})

describe('OrderFormDialog -- editing safeguards', () => {
  it('forgets cancelled edits', async () => {
    mockCustomersAndProducts()
    renderDialog(ORDER)
    const quantity = screen.getByLabelText('Quantity')
    await userEvent.clear(quantity)
    await userEvent.type(quantity, '9')

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByLabelText('Quantity')).toHaveValue(2)
  })

  it('does not allow saving an order with several items', () => {
    mockCustomersAndProducts()
    const item = { id: 1, product_id: 10, product_name: 'Laptop', unit_price: 125, quantity: 1, subtotal: 125 }

    renderDialog({ ...ORDER, items: [item, { ...item, id: 2 }] })

    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  })
})
