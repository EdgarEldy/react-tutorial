import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import { CustomerDetailPage } from './CustomerDetailPage'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { CustomerResponse, OrderResponse } from '../types'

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
  total: 325,
  products: [
    {
      order_id: 9,
      product_id: 10,
      product_name: 'Laptop',
      unit_price: 125,
      quantity: 2,
      total: 250,
    },
  ],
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
    unit_price: 125,
    description: 'Portable computer',
    active: true,
    category_id: 1,
    category_name: 'Computers',
    images: [],
  },
  quantity: 2,
  total_amount: 250,
  items: [],
}

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'warn' }))
afterAll(() => server.close())
afterEach(() => server.resetHandlers())

function renderDetail(id = '1'): void {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/customers/${id}`]}>
        <Routes>
          <Route path="/customers/:id" element={<CustomerDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function ordersPage(items: OrderResponse[] = [ORDER]): PageResponse<OrderResponse> {
  return {
    content: items,
    page: 0,
    size: 10,
    totalElements: items.length,
    totalPages: 1,
  }
}

describe('CustomerDetailPage -- loading state', () => {
  it('shows a loading spinner while customer detail is pending', () => {
    server.use(
      http.get(`${BASE}/customers/1`, () => new Promise<never>(() => undefined)),
    )
    renderDetail()

    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})

describe('CustomerDetailPage -- error state', () => {
  it('shows an error banner and retry for a 500 response', async () => {
    server.use(
      http.get(`${BASE}/customers/1`, () =>
        HttpResponse.json(
          { success: false, message: 'Server error', data: null, timestamp: '' },
          { status: 500 },
        ),
      ),
    )
    renderDetail()

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
  })

  it('retrieves customer details after retry', async () => {
    let requestCount = 0
    server.use(
      http.get(`${BASE}/customers/1`, () => {
        requestCount += 1
        if (requestCount === 1) {
          return HttpResponse.json(
            { success: false, message: 'Server error', data: null, timestamp: '' },
            { status: 500 },
          )
        }
        return HttpResponse.json(ok(CUSTOMER))
      }),
    )
    renderDetail()

    await userEvent.click(await screen.findByRole('button', { name: /try again/i }))

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
  })
})

describe('CustomerDetailPage -- not found state', () => {
  it('shows the not-found state for a 404 response', async () => {
    server.use(
      http.get(`${BASE}/customers/999`, () =>
        HttpResponse.json(
          { success: false, message: 'Customer not found', data: null, timestamp: '' },
          { status: 404 },
        ),
      ),
    )
    renderDetail('999')

    expect(await screen.findByRole('heading', {
      name: 'Customer not found',
      level: 1,
    })).toBeInTheDocument()
  })

  it('shows the not-found state for a malformed route id', async () => {
    renderDetail('invalid')

    expect(await screen.findByText(/customer link is invalid/i)).toBeInTheDocument()
  })
})

describe('CustomerDetailPage -- customer data', () => {
  it('renders customer info, lifetime total, and distinct order-line semantics', async () => {
    server.use(
      http.get(`${BASE}/customers/1`, () =>
        HttpResponse.json(ok({
          ...CUSTOMER,
          products: [
            CUSTOMER.products[0],
            { ...CUSTOMER.products[0], order_id: 12, quantity: 1, total: 125 },
          ],
        })),
      ),
      http.get(`${BASE}/customers/1/orders`, () => HttpResponse.json(ok(ordersPage([])))),
    )
    renderDetail()

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('ada@example.com')).toBeInTheDocument()
    expect(screen.getAllByText('Laptop')).toHaveLength(2)
    expect(screen.getAllByText('#9')).toHaveLength(1)
    expect(screen.getAllByText('#12')).toHaveLength(1)
    expect(screen.getByText('Lifetime total')).toBeInTheDocument()
    expect(screen.getByText('€325.00')).toBeInTheDocument()
  })

  it('shows an empty ordered-products state', async () => {
    server.use(
      http.get(`${BASE}/customers/1`, () =>
        HttpResponse.json(ok({ ...CUSTOMER, products: [] })),
      ),
      http.get(`${BASE}/customers/1/orders`, () => HttpResponse.json(ok(ordersPage([])))),
    )
    renderDetail()

    expect(await screen.findByText(/no ordered products/i)).toBeInTheDocument()
  })
})

describe('CustomerDetailPage -- paginated orders', () => {
  it('renders order history data and pagination controls', async () => {
    server.use(
      http.get(`${BASE}/customers/1`, () => HttpResponse.json(ok(CUSTOMER))),
      http.get(`${BASE}/customers/1/orders`, ({ request }) => {
        const url = new URL(request.url)
        const page = url.searchParams.get('page')
        return HttpResponse.json(ok({
          content: [ORDER],
          page: Number(page ?? '0'),
          size: 10,
          totalElements: 11,
          totalPages: 2,
        }))
      }),
    )
    renderDetail()

    expect(await screen.findByText('ORD-9')).toBeInTheDocument()
    expect(screen.getByText(/page 1 of 2/i)).toBeInTheDocument()
  })

  it('loads the next order page when Next is clicked', async () => {
    server.use(
      http.get(`${BASE}/customers/1`, () => HttpResponse.json(ok(CUSTOMER))),
      http.get(`${BASE}/customers/1/orders`, ({ request }) => {
        const url = new URL(request.url)
        const page = Number(url.searchParams.get('page') ?? '0')
        return HttpResponse.json(ok({
          content: [{ ...ORDER, id: page + 9, order_number: `ORD-${page + 9}` }],
          page,
          size: 10,
          totalElements: 11,
          totalPages: 2,
        }))
      }),
    )
    renderDetail()

    await screen.findByText('ORD-9')
    await userEvent.click(screen.getByRole('button', { name: /next/i }))

    expect(await screen.findByText('ORD-10')).toBeInTheDocument()
  })
})
