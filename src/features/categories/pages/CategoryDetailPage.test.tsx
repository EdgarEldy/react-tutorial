/**
 * Tests for src/features/categories/pages/CategoryDetailPage.tsx
 *
 * WHY these tests?
 * Category detail reads are public and expose nested product data. These tests
 * cover loading, retryable server errors, 404 not-found behavior, and product
 * rendering for successful detail responses.
 */

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import { CategoryDetailPage } from './CategoryDetailPage'
import type { ApiResponse } from '@/types/api'
import type { CategoryResponse, ProductResponse } from '../types'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const PRODUCT: ProductResponse = {
  id: 10,
  product_name: 'Laptop',
  unit_price: 1499.99,
  description: 'Portable computer',
  active: true,
  category_id: 1,
  category_name: 'Electronics',
  images: [],
}

const CATEGORY: CategoryResponse = {
  id: 1,
  category_name: 'Electronics',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
  products: [PRODUCT],
}

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'warn' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
})

function renderDetail(id = '1'): void {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/categories/${id}`]}>
        <Routes>
          <Route path="/categories/:id" element={<CategoryDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('CategoryDetailPage -- loading state', () => {
  it('shows a loading spinner while category details are pending', () => {
    server.use(
      http.get(`${BASE}/categories/1`, () => new Promise<never>(() => undefined)),
    )
    renderDetail()

    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})

describe('CategoryDetailPage -- error state', () => {
  it('shows an error banner and retry for a 500 response', async () => {
    server.use(
      http.get(`${BASE}/categories/1`, () =>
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

  it('retrieves category details after retry', async () => {
    let requestCount = 0
    server.use(
      http.get(`${BASE}/categories/1`, () => {
        requestCount += 1
        if (requestCount === 1) {
          return HttpResponse.json(
            { success: false, message: 'Server error', data: null, timestamp: '' },
            { status: 500 },
          )
        }
        return HttpResponse.json(ok(CATEGORY))
      }),
    )
    renderDetail()

    await userEvent.click(await screen.findByRole('button', { name: /try again/i }))

    expect(await screen.findByText('Electronics')).toBeInTheDocument()
  })
})

describe('CategoryDetailPage -- not found state', () => {
  it('shows the not-found state for a 404 response', async () => {
    server.use(
      http.get(`${BASE}/categories/999`, () =>
        HttpResponse.json(
          { success: false, message: 'Category not found', data: null, timestamp: '' },
          { status: 404 },
        ),
      ),
    )
    renderDetail('999')

    expect(await screen.findByRole('heading', {
      name: 'Category not found',
      level: 1,
    })).toBeInTheDocument()
  })

  it('shows the not-found state for a malformed route id', async () => {
    renderDetail('invalid')

    expect(await screen.findByText(/category link is invalid/i)).toBeInTheDocument()
  })
})

describe('CategoryDetailPage -- data state', () => {
  it('renders category metadata and the associated products table', async () => {
    server.use(
      http.get(`${BASE}/categories/1`, () => HttpResponse.json(ok(CATEGORY))),
    )
    renderDetail()

    expect(await screen.findByText('Electronics')).toBeInTheDocument()
    expect(screen.getByText('Laptop')).toBeInTheDocument()
    expect(screen.getByText('Portable computer')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
  })

  it('shows the empty product state for a category with no products', async () => {
    server.use(
      http.get(`${BASE}/categories/1`, () =>
        HttpResponse.json(ok({ ...CATEGORY, products: [] })),
      ),
    )
    renderDetail()

    expect(await screen.findByText(/no products in this category/i)).toBeInTheDocument()
  })
})
