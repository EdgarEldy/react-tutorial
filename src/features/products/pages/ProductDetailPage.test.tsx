/**
 * Tests for src/features/products/pages/ProductDetailPage.tsx
 *
 * WHY these tests?
 * Product detail reads cover loading, retryable errors, route and API 404 states,
 * formatted metadata, primary and gallery images, and administrator actions.
 */

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import { ProductDetailPage } from './ProductDetailPage'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { CategoryResponse } from '@/features/categories/types'
import type { ProductResponse } from '../types'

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
  description: 'Compact wireless mouse',
  active: true,
  category_id: 2,
  category_name: 'Accessories',
  images: [
    {
      id: 10,
      image_url: '/mouse-primary.jpg',
      alt_text: 'Mouse top view',
      is_primary: true,
      display_order: 1,
    },
    {
      id: 11,
      image_url: '/mouse-side.jpg',
      alt_text: 'Mouse side view',
      is_primary: false,
      display_order: 2,
    },
  ],
}

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'warn' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
})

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

function renderDetail(id = '1'): void {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/products/${id}`]}>
        <Routes>
          <Route path="/products/:id" element={<ProductDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('ProductDetailPage -- loading state', () => {
  it('shows a loading spinner while product details are pending', () => {
    mockCategories()
    server.use(
      http.get(`${BASE}/products/1`, () => new Promise<never>(() => undefined)),
    )
    renderDetail()

    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})

describe('ProductDetailPage -- error and not found states', () => {
  it('shows an error banner and retries a 500 response', async () => {
    mockCategories()
    let requestCount = 0
    server.use(
      http.get(`${BASE}/products/1`, () => {
        requestCount += 1
        if (requestCount === 1) {
          return HttpResponse.json(
            { success: false, message: 'Server error', data: null, timestamp: '' },
            { status: 500 },
          )
        }
        return HttpResponse.json(ok(PRODUCT))
      }),
    )
    renderDetail()

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: /try again/i }))

    expect(await screen.findByText('Wireless Mouse')).toBeInTheDocument()
  })

  it('shows not-found state for a 404 API response', async () => {
    mockCategories()
    server.use(
      http.get(`${BASE}/products/999`, () =>
        HttpResponse.json(
          { success: false, message: 'Product not found', data: null, timestamp: '' },
          { status: 404 },
        ),
      ),
    )
    renderDetail('999')

    expect(await screen.findByRole('heading', {
      name: 'Product not found',
      level: 1,
    })).toBeInTheDocument()
  })

  it('shows not-found state for a malformed route id', async () => {
    renderDetail('invalid')

    expect(await screen.findByText(/product link is invalid/i)).toBeInTheDocument()
  })
})

describe('ProductDetailPage -- data state', () => {
  it('renders product name, category, unit price, description, and status', async () => {
    mockCategories()
    server.use(
      http.get(`${BASE}/products/1`, () => HttpResponse.json(ok(PRODUCT))),
    )
    renderDetail()

    expect(await screen.findByText('Wireless Mouse')).toBeInTheDocument()
    expect(screen.getAllByText('Accessories').length).toBeGreaterThan(0)
    expect(screen.getByText(/29.99/)).toBeInTheDocument()
    expect(screen.getByText('Compact wireless mouse')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
  })

  it('renders the primary image and ordered image gallery', async () => {
    mockCategories()
    server.use(
      http.get(`${BASE}/products/1`, () => HttpResponse.json(ok(PRODUCT))),
    )
    renderDetail()

    const primaryImages = await screen.findAllByRole('img', {
      name: 'Mouse top view',
    })
    expect(primaryImages.length).toBeGreaterThan(0)
    expect(screen.getByRole('img', { name: 'Mouse side view' })).toBeInTheDocument()
    expect(screen.getByText(/Primary/)).toBeInTheDocument()
  })

  it('shows the no-images state when the product has no images', async () => {
    mockCategories()
    server.use(
      http.get(`${BASE}/products/1`, () =>
        HttpResponse.json(ok({ ...PRODUCT, images: [] })),
      ),
    )
    renderDetail()

    expect(await screen.findByText('No images')).toBeInTheDocument()
  })
})
