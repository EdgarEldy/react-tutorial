/**
 * Tests for src/features/products/dialogs/ProductFormDialog.tsx
 *
 * WHY these tests?
 * The product form validates contract fields, loads categories for both modes,
 * preserves edits on conflict, and offers a reload action for concurrent updates.
 */

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import { ProductFormDialog } from './ProductFormDialog'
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
  description: 'Compact mouse',
  active: true,
  category_id: 2,
  category_name: 'Accessories',
  images: [],
}

const BASE = '/api/v1'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'warn' }))
afterAll(() => server.close())
afterEach(() => {
  server.resetHandlers()
  vi.clearAllMocks()
})

function renderDialog(
  product: ProductResponse | null,
  onClose = vi.fn(),
): { onClose: ReturnType<typeof vi.fn> } {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <ProductFormDialog open={true} onClose={onClose} product={product} />
    </QueryClientProvider>,
  )
  return { onClose }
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

async function selectAccessories(): Promise<void> {
  const combobox = screen.getByRole('combobox')
  await waitFor(() => expect(combobox).toBeEnabled())
  const nativeSelect = combobox.parentElement?.querySelector('select')
  if (nativeSelect) {
    fireEvent.change(nativeSelect, { target: { value: '2' } })
  }
}

describe('ProductFormDialog -- fields and validation', () => {
  it('renders create fields and loads categories with size 1000', async () => {
    let capturedUrl = ''
    server.use(
      http.get(`${BASE}/categories`, ({ request }) => {
        capturedUrl = request.url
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

    renderDialog(null)

    expect(screen.getByRole('heading', { name: /create product/i })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /product name/i })).toHaveValue('')
    await waitFor(() => expect(capturedUrl).toContain('size=1000'))
    expect(await screen.findByRole('combobox')).toBeEnabled()
    expect(capturedUrl).toContain('size=1000')
  })

  it('blocks unit_price values that are not greater than zero', async () => {
    mockCategories()
    renderDialog(null)

    await userEvent.type(screen.getByRole('textbox', { name: /product name/i }), 'Keyboard')
    await waitFor(() => expect(screen.getByRole('combobox')).toBeEnabled())
    await selectAccessories()
    await userEvent.clear(screen.getByRole('spinbutton', { name: /unit price/i }))
    await userEvent.type(screen.getByRole('spinbutton', { name: /unit price/i }), '0')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByText(/unit price must be greater than 0/i)).toBeInTheDocument()
  })

  it('pre-fills all editable values in edit mode', () => {
    mockCategories()
    renderDialog(PRODUCT)

    expect(screen.getByRole('heading', { name: /edit product/i })).toBeInTheDocument()
    expect(screen.getByDisplayValue('Wireless Mouse')).toBeInTheDocument()
    expect(screen.getByDisplayValue('29.99')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Compact mouse')).toBeInTheDocument()
  })

  it('disables submit while an update request is pending', async () => {
    mockCategories()
    server.use(
      http.put(`${BASE}/products/1`, () => new Promise<never>(() => undefined)),
    )
    renderDialog(PRODUCT)

    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    expect(await screen.findByRole('button', { name: /saving/i })).toBeDisabled()
  })
})

describe('ProductFormDialog -- server errors', () => {
  it('shows 409 feedback, keeps the dialog open, and reloads latest values', async () => {
    mockCategories()
    let detailRequestCount = 0
    server.use(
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
        return HttpResponse.json(ok({
          ...PRODUCT,
          product_name: 'Latest Mouse',
          unit_price: 39.99,
        }))
      }),
    )
    const { onClose } = renderDialog(PRODUCT)

    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    expect(await screen.findByText(/this product changed elsewhere/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reload/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /edit product/i })).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: /reload/i }))
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: /product name/i })).toHaveValue('Latest Mouse')
      expect(screen.getByRole('spinbutton', { name: /unit price/i })).toHaveValue(39.99)
    })
  })

  it('maps 400 fieldErrors onto product fields', async () => {
    mockCategories()
    server.use(
      http.post(`${BASE}/products`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Validation failed',
              status: 400,
              detail: 'Input validation error',
              instance: '/api/v1/products',
              fieldErrors: { unit_price: 'Unit price is invalid' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )
    const { onClose } = renderDialog(null)

    await userEvent.type(screen.getByRole('textbox', { name: /product name/i }), 'Keyboard')
    await waitFor(() => expect(screen.getByRole('combobox')).toBeEnabled())
    await selectAccessories()
    await userEvent.clear(screen.getByRole('spinbutton', { name: /unit price/i }))
    await userEvent.type(screen.getByRole('spinbutton', { name: /unit price/i }), '10')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByText('Unit price is invalid')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})
