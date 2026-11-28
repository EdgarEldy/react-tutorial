import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import { CustomersPage } from './CustomersPage'
import { useAuthStore } from '@/stores/auth.store'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { CustomerResponse } from '../types'

vi.mock('@/lib/toast', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    loading: vi.fn(() => ''),
    dismiss: vi.fn(),
  },
}))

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

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'warn' }))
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
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CustomersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('CustomersPage -- loading state', () => {
  it('shows a loading spinner while fetching customers', () => {
    server.use(
      http.get(`${BASE}/customers`, () => new Promise<never>(() => undefined)),
    )
    renderPage()

    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})

describe('CustomersPage -- error state', () => {
  it('shows an error banner and retry button', async () => {
    server.use(
      http.get(`${BASE}/customers`, () =>
        HttpResponse.json(
          { success: false, message: 'Server error', data: null, timestamp: '' },
          { status: 500 },
        ),
      ),
    )
    renderPage()

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
  })

  it('retrieves customers when retry is clicked', async () => {
    let requestCount = 0
    server.use(
      http.get(`${BASE}/customers`, () => {
        requestCount += 1
        if (requestCount === 1) {
          return HttpResponse.json(
            { success: false, message: 'Server error', data: null, timestamp: '' },
            { status: 500 },
          )
        }
        return HttpResponse.json(ok(customerPage()))
      }),
    )
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: /try again/i }))

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
  })
})

describe('CustomersPage -- empty and data states', () => {
  it('shows the empty state when no customers are returned', async () => {
    server.use(
      http.get(`${BASE}/customers`, () => HttpResponse.json(ok(customerPage([])))),
    )
    renderPage()

    expect(await screen.findByText(/no customers found/i)).toBeInTheDocument()
  })

  it('renders customer rows for returned data', async () => {
    server.use(
      http.get(`${BASE}/customers`, () =>
        HttpResponse.json(ok(customerPage([
          CUSTOMER,
          { ...CUSTOMER, id: 2, first_name: 'Grace', last_name: 'Hopper', email: 'grace@example.com' },
        ]))),
      ),
    )
    renderPage()

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('Grace Hopper')).toBeInTheDocument()
  })
})

describe('CustomersPage -- search', () => {
  it('passes the debounced search value to the customer request', async () => {
    let latestUrl = ''
    server.use(
      http.get(`${BASE}/customers`, ({ request }) => {
        latestUrl = request.url
        return HttpResponse.json(ok(customerPage()))
      }),
    )
    renderPage()

    await userEvent.type(
      screen.getByRole('textbox', { name: /search customer name/i }),
      'Ada',
    )

    await waitFor(
      () => expect(latestUrl).toContain('search=Ada'),
      { timeout: 1500 },
    )
  })
})

describe('CustomersPage -- ADMIN gating', () => {
  it('hides create and row actions for a non-admin user', async () => {
    useAuthStore.setState({
      token: null,
      claims: null,
      roles: ['USER'],
      permissions: [],
      isAuthenticated: true,
      isAdmin: false,
      currentUser: null,
    })
    server.use(
      http.get(`${BASE}/customers`, () => HttpResponse.json(ok(customerPage()))),
    )
    renderPage()

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /create customer/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /open menu/i })).not.toBeInTheDocument()
  })
})
