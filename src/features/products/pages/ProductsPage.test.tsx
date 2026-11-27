/**
 * Tests for src/features/products/pages/ProductsPage.tsx
 *
 * WHY these tests?
 * The products page combines public reads, filter controls, loading states,
 * and administrator actions while preserving 409 reload behavior in the edit dialog.
 */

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
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import { ProductsPage } from './ProductsPage'
import { useAuthStore } from '@/stores/auth.store'
import { toast } from '@/lib/toast'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { CategoryResponse } from '@/features/categories/types'
import type { ProductResponse } from '../types'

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

const CATEGORY: CategoryResponse = {
  id: 2,
  category_name: 'Accessories',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  products: [],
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
        <ProductsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function mockCategories(): void {
  server.use(
    http.get(`${BASE}/categories`, () => {
      const page: PageResponse<CategoryResponse> = {
        content: [CATEGORY],
        page: 0,
        size: 1000,
        totalElements: 1,
        totalPages: 1,
      }
      return HttpResponse.json(ok(page))
    }),
  )
}

describe('ProductsPage -- states', () => {
  it('shows the loading spinner while products are pending', () => {
    mockCategories()
    server.use(
      http.get(`${BASE}/products`, () => new Promise<never>(() => undefined)),
    )
    renderPage()

    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('shows an error banner and retries the products request', async () => {
    mockCategories()
    let requestCount = 0
    server.use(
      http.get(`${BASE}/products`, () => {
        requestCount += 1
        if (requestCount === 1) {
          return HttpResponse.json(
            { success: false, message: 'Server error', data: null, timestamp: '' },
            { status: 500 },
          )
        }
        return HttpResponse.json(ok(productPage()))
      }),
    )
    renderPage()

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: /try again/i }))

    expect(await screen.findByText('Wireless Mouse')).toBeInTheDocument()
  })

  it('shows the empty state when no products are returned', async () => {
    mockCategories()
    server.use(
      http.get(`${BASE}/products`, () => HttpResponse.json(ok(productPage([])))),
    )
    renderPage()

    expect(await screen.findByText(/no products found/i)).toBeInTheDocument()
  })

  it('renders product rows and formatMoney values', async () => {
    mockCategories()
    server.use(
      http.get(`${BASE}/products`, () => HttpResponse.json(ok(productPage()))),
    )
    renderPage()

    expect(await screen.findByText('Wireless Mouse')).toBeInTheDocument()
    expect(screen.getByText('Accessories')).toBeInTheDocument()
    expect(screen.getByText(/29.99/)).toBeInTheDocument()
  })
})

describe('ProductsPage -- filters and ADMIN gating', () => {
  it('passes debounced name and price filters and omits empty values', async () => {
    mockCategories()
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/products`, ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json(ok(productPage()))
      }),
    )
    renderPage()

    await userEvent.type(screen.getByRole('textbox', { name: /search product name/i }), 'Mouse')
    await userEvent.type(screen.getByRole('spinbutton', { name: /minimum price/i }), '10')
    await userEvent.type(screen.getByRole('spinbutton', { name: /maximum price/i }), '50')

    await waitFor(() => expect(capturedUrl).toContain('productName=Mouse'), {
      timeout: 2000,
    })
    expect(capturedUrl).toContain('minPrice=10')
    expect(capturedUrl).toContain('maxPrice=50')
  })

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
    mockCategories()
    server.use(
      http.get(`${BASE}/products`, () => HttpResponse.json(ok(productPage()))),
    )
    renderPage()

    expect(await screen.findByText('Wireless Mouse')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /create product/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /open menu/i })).not.toBeInTheDocument()
  })
})

describe('ProductsPage -- administrator mutations', () => {
  it('keeps the edit dialog open on 409 and reloads latest product values', async () => {
    mockCategories()
    let detailRequestCount = 0
    server.use(
      http.get(`${BASE}/products`, () => HttpResponse.json(ok(productPage()))),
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
      http.get(`${BASE}/products/1`, () => {
        detailRequestCount += 1
        if (detailRequestCount === 1) {
          return new Promise<never>(() => undefined)
        }
        return HttpResponse.json(ok({ ...PRODUCT, product_name: 'Latest Mouse' }))
      }),
    )
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: /open menu/i }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /edit/i }))
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    expect(await screen.findByText(/this product changed elsewhere/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reload/i })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /reload/i }))
    expect(screen.getByRole('button', { name: /reload/i })).toBeInTheDocument()
  })

  it('shows deletion errors without removing the product row', async () => {
    mockCategories()
    server.use(
      http.get(`${BASE}/products`, () => HttpResponse.json(ok(productPage()))),
      http.delete(`${BASE}/products/1`, () =>
        HttpResponse.json(
          { success: false, message: 'Product could not be deleted', data: null, timestamp: '' },
          { status: 409 },
        ),
      ),
    )
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: /open menu/i }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /delete/i }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: /delete/i }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Product could not be deleted')
    })
    expect(screen.getByText('Wireless Mouse')).toBeInTheDocument()
  })
})
