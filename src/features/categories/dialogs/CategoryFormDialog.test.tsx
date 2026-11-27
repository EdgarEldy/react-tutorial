/**
 * Tests for src/features/categories/dialogs/CategoryFormDialog.tsx
 *
 * WHY these tests?
 * The shared category form handles create and edit modes, client and server
 * validation, pending submissions, and 422 business rule errors. These tests
 * verify that 422 feedback stays inline and leaves the dialog open.
 */

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import { CategoryFormDialog } from './CategoryFormDialog'
import type { ApiResponse } from '@/types/api'
import type { CategoryResponse } from '../types'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const CATEGORY: CategoryResponse = {
  id: 5,
  category_name: 'Electronics',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  products: [],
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
  category: CategoryResponse | null,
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
      <CategoryFormDialog open={true} onClose={onClose} category={category} />
    </QueryClientProvider>,
  )
  return { onClose }
}

describe('CategoryFormDialog -- fields and modes', () => {
  it('renders the create title and category name field', () => {
    renderDialog(null)

    expect(screen.getByRole('heading', { name: /create category/i })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /category name/i })).toHaveValue('')
  })

  it('blocks empty submission with Zod validation', async () => {
    renderDialog(null)

    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByText(/category name must be at least 2 characters/i)).toBeInTheDocument()
  })

  it('pre-fills category name in edit mode', () => {
    renderDialog(CATEGORY)

    expect(screen.getByRole('heading', { name: /edit category/i })).toBeInTheDocument()
    expect(screen.getByDisplayValue('Electronics')).toBeInTheDocument()
  })

  it('updates a category and closes after success', async () => {
    server.use(
      http.put(`${BASE}/categories/5`, () =>
        HttpResponse.json(ok({ ...CATEGORY, category_name: 'Computers' })),
      ),
    )
    const { onClose } = renderDialog(CATEGORY)

    const input = screen.getByDisplayValue('Electronics')
    await userEvent.clear(input)
    await userEvent.type(input, 'Computers')
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  })

  it('disables submit while the create request is pending', async () => {
    server.use(
      http.post(`${BASE}/categories`, () => new Promise<never>(() => undefined)),
    )
    renderDialog(null)

    await userEvent.type(screen.getByRole('textbox', { name: /category name/i }), 'Books')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByRole('button', { name: /saving/i })).toBeDisabled()
  })
})

describe('CategoryFormDialog -- validation and business rule errors', () => {
  it('maps fieldErrors onto the category name field after 400', async () => {
    server.use(
      http.post(`${BASE}/categories`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Validation failed',
              status: 400,
              detail: 'Input validation error',
              instance: '/api/v1/categories',
              fieldErrors: { category_name: 'Category name must not be blank' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )
    renderDialog(null)

    await userEvent.type(screen.getByRole('textbox', { name: /category name/i }), 'Books')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByText('Category name must not be blank')).toBeInTheDocument()
  })

  it('shows a 422 backend message inline and keeps the dialog open', async () => {
    server.use(
      http.post(`${BASE}/categories`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Category name already exists',
            data: {
              title: 'Business rule violation',
              status: 422,
              detail: 'Category name already exists',
              instance: '/api/v1/categories',
            },
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )
    const { onClose } = renderDialog(null)

    await userEvent.type(screen.getByRole('textbox', { name: /category name/i }), 'Books')
    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByText('Category name already exists')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /create category/i })).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})
