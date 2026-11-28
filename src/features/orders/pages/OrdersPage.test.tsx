import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { useAuthStore } from '@/stores/auth.store'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { CustomerResponse } from '@/features/customers/types'
import type { ProductResponse } from '@/features/products/types'
import type { OrderResponse } from '../types'
import { OrdersPage } from './OrdersPage'

vi.mock('@/lib/toast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), loading: vi.fn(() => ''), dismiss: vi.fn() },
}))

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const CUSTOMER: CustomerResponse = {
  id: 1,
  first_name: 'Ada',
  last_name: 'Lovelace',
  telephone: '+44',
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
  status: 'CONFIRMED',
  customer: { id: 1, first_name: 'Ada', last_name: 'Lovelace', telephone: '+44', email: 'ada@example.com', address: 'London' },
  product: { id: 10, product_name: 'Laptop', unit_price: 125, description: 'Portable', active: true, category_id: 1, category_name: 'Computers', images: [] },
  quantity: 2,
  total_amount: 250,
  items: [],
}

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
  HTMLElement.prototype.hasPointerCapture = vi.fn(() => false)
  HTMLElement.prototype.setPointerCapture = vi.fn()
  HTMLElement.prototype.releasePointerCapture = vi.fn()
  HTMLElement.prototype.scrollIntoView = vi.fn()
})
afterAll(() => server.close())
beforeEach(() => {
  useAuthStore.setState({
    token: 'fake.test.token',
    claims: null,
    roles: ['ADMIN'],
    permissions: [],
    isAuthenticated: true,
    isAdmin: true,
    currentUser: null,
  })
  localStorage.setItem('token', 'fake.test.token')
})
afterEach(() => {
  server.resetHandlers()
  localStorage.clear()
  vi.clearAllMocks()
  useAuthStore.getState().clearToken()
})

function renderPage(): void {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <OrdersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function mockFilters(): void {
  server.use(
    http.get(`${BASE}/customers`, () => HttpResponse.json(ok({
      content: [CUSTOMER],
      page: 0,
      size: 1000,
      totalElements: 1,
      totalPages: 1,
    }))),
    http.get(`${BASE}/products`, () => HttpResponse.json(ok({
      content: [PRODUCT],
      page: 0,
      size: 1000,
      totalElements: 1,
      totalPages: 1,
    }))),
  )
}

describe('OrdersPage -- states', () => {
  it('shows loading while orders are pending', () => {
    mockFilters()
    server.use(http.get(`${BASE}/orders`, () => new Promise<never>(() => undefined)))
    renderPage()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('shows error with retry', async () => {
    mockFilters()
    server.use(http.get(`${BASE}/orders`, () => HttpResponse.json(
      { success: false, message: 'Server error', data: null, timestamp: '' },
      { status: 500 },
    )))
    renderPage()
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
  })

  it('shows empty state', async () => {
    mockFilters()
    server.use(http.get(`${BASE}/orders`, () => HttpResponse.json(ok({
      content: [], page: 0, size: 10, totalElements: 0, totalPages: 0,
    }))))
    renderPage()
    expect(await screen.findByText(/no orders found/i)).toBeInTheDocument()
  })

  it('renders flat order rows, customer, product, badge and server total', async () => {
    mockFilters()
    server.use(http.get(`${BASE}/orders`, () => HttpResponse.json(ok({
      content: [ORDER], page: 0, size: 10, totalElements: 1, totalPages: 1,
    }))))
    renderPage()
    expect(await screen.findByText('ORD-9')).toBeInTheDocument()
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('Laptop')).toBeInTheDocument()
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument()
    expect(screen.getByText(/250.00/)).toBeInTheDocument()
  })
})

describe('OrdersPage -- filters and ADMIN gating', () => {
  it('sends customerId and productId filter parameters', async () => {
    mockFilters()
    let url = ''
    server.use(http.get(`${BASE}/orders`, ({ request }) => {
      url = request.url
      return HttpResponse.json(ok({
        content: [ORDER], page: 0, size: 10, totalElements: 1, totalPages: 1,
      }))
    }))
    renderPage()

    const triggers = await screen.findAllByRole('combobox')
    await userEvent.click(triggers[0])
    await userEvent.click(await screen.findByRole('option', { name: /Ada Lovelace/i }))
    await userEvent.click(triggers[1])
    await userEvent.click(await screen.findByRole('option', { name: /Laptop/i }))

    await waitFor(() => expect(url).toContain('customerId=1'))
    expect(url).toContain('productId=10')
  })

  it('hides create and row actions for non-admin users', async () => {
    useAuthStore.setState({
      token: 'fake.test.token',
      claims: null,
      roles: ['USER'],
      permissions: [],
      isAuthenticated: true,
      isAdmin: false,
      currentUser: null,
    })
    mockFilters()
    server.use(http.get(`${BASE}/orders`, () => HttpResponse.json(ok({
      content: [ORDER], page: 0, size: 10, totalElements: 1, totalPages: 1,
    }))))
    renderPage()

    expect(await screen.findByText('ORD-9')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /create order/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /open menu/i })).not.toBeInTheDocument()
  })
})
