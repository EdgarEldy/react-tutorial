import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { useAuthStore } from '@/stores/auth.store'
import type { ApiResponse } from '@/types/api'
import type { OrderResponse } from '../types'
import { OrderDetailPage } from './OrderDetailPage'

vi.mock('@/lib/toast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), loading: vi.fn(() => ''), dismiss: vi.fn() },
}))

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const ORDER: OrderResponse = {
  id: 9,
  order_number: 'ORD-9',
  status: 'CONFIRMED',
  customer: { id: 1, first_name: 'Ada', last_name: 'Lovelace', telephone: '+44', email: 'ada@example.com', address: 'London' },
  product: { id: 10, product_name: 'Laptop', unit_price: 125, description: 'Portable', active: true, category_id: 1, category_name: 'Computers', images: [] },
  quantity: 2,
  total_amount: 250,
  items: [{ id: 3, product_id: 10, product_name: 'Laptop', unit_price: 125, quantity: 2, subtotal: 250 }],
}

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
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

function renderDetail(id = '9'): void {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/orders/${id}`]}>
        <Routes>
          <Route path="/orders/:id" element={<OrderDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('OrderDetailPage', () => {
  it('shows loading while detail is pending', () => {
    server.use(http.get(`${BASE}/orders/9`, () => new Promise<never>(() => undefined)))
    renderDetail()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('shows error and retry for a 500 response', async () => {
    server.use(http.get(`${BASE}/orders/9`, () => HttpResponse.json(
      { success: false, message: 'Server error', data: null, timestamp: '' },
      { status: 500 },
    )))
    renderDetail()
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
  })

  it('shows not found for 404 and malformed route ids', async () => {
    server.use(http.get(`${BASE}/orders/999`, () => HttpResponse.json(
      { success: false, message: 'Order not found', data: null, timestamp: '' },
      { status: 404 },
    )))
    renderDetail('999')
    expect(await screen.findByRole('heading', { name: 'Order not found', level: 1 })).toBeInTheDocument()

    renderDetail('invalid')
    expect(await screen.findByText(/order link is invalid/i)).toBeInTheDocument()
  })

  it('renders order number, status, customer, product, items and server total', async () => {
    server.use(http.get(`${BASE}/orders/9`, () => HttpResponse.json(ok(ORDER))))
    renderDetail()
    expect(await screen.findByRole('heading', { name: 'ORD-9', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument()
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('ada@example.com')).toBeInTheDocument()
    expect(screen.getAllByText('Laptop')).toHaveLength(2)
    expect(screen.getAllByText(/250.00/).length).toBeGreaterThan(0)
    expect(screen.getByText('Order items')).toBeInTheDocument()
  })

  it('allows a retry after an initial server error', async () => {
    let count = 0
    server.use(http.get(`${BASE}/orders/9`, () => {
      count += 1
      if (count === 1) {
        return HttpResponse.json(
          { success: false, message: 'Server error', data: null, timestamp: '' },
          { status: 500 },
        )
      }
      return HttpResponse.json(ok(ORDER))
    }))
    renderDetail()
    await userEvent.click(await screen.findByRole('button', { name: /try again/i }))
    expect(await screen.findByRole('heading', { name: 'ORD-9', level: 1 })).toBeInTheDocument()
  })
})
