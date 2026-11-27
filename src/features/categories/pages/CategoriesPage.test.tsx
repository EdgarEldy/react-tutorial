/**
 * Tests for src/features/categories/pages/CategoriesPage.tsx
 *
 * WHY these tests?
 * CategoriesPage combines public reads with administrator writes. These tests
 * cover loading, error and retry, empty and data states, ADMIN-only actions,
 * and 422 deletion behavior that must keep the category row visible.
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
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import { CategoriesPage } from './CategoriesPage'
import { useAuthStore } from '@/stores/auth.store'
import { toast } from '@/lib/toast'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { CategoryResponse } from '../types'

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
  id: 1,
  category_name: 'Electronics',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  products: [],
}

function categoryPage(items: CategoryResponse[] = [CATEGORY]): PageResponse<CategoryResponse> {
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
        <CategoriesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('CategoriesPage -- loading state', () => {
  it('shows a loading spinner while fetching categories', () => {
    server.use(
      http.get(`${BASE}/categories`, () => new Promise<never>(() => undefined)),
    )
    renderPage()

    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})

describe('CategoriesPage -- error state', () => {
  it('shows an error banner and retry button', async () => {
    server.use(
      http.get(`${BASE}/categories`, () =>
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

  it('retrieves categories when retry is clicked', async () => {
    let requestCount = 0
    server.use(
      http.get(`${BASE}/categories`, () => {
        requestCount += 1
        if (requestCount === 1) {
          return HttpResponse.json(
            { success: false, message: 'Server error', data: null, timestamp: '' },
            { status: 500 },
          )
        }
        return HttpResponse.json(ok(categoryPage()))
      }),
    )
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: /try again/i }))

    expect(await screen.findByText('Electronics')).toBeInTheDocument()
  })
})

describe('CategoriesPage -- empty and data states', () => {
  it('shows the empty state when no categories are returned', async () => {
    server.use(
      http.get(`${BASE}/categories`, () => HttpResponse.json(ok(categoryPage([])))),
    )
    renderPage()

    expect(await screen.findByText(/no categories found/i)).toBeInTheDocument()
  })

  it('renders category rows for returned data', async () => {
    server.use(
      http.get(`${BASE}/categories`, () =>
        HttpResponse.json(ok(categoryPage([
          CATEGORY,
          { ...CATEGORY, id: 2, category_name: 'Books', products: [] },
        ]))),
      ),
    )
    renderPage()

    expect(await screen.findByText('Electronics')).toBeInTheDocument()
    expect(screen.getByText('Books')).toBeInTheDocument()
  })
})

describe('CategoriesPage -- ADMIN gating', () => {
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
      http.get(`${BASE}/categories`, () => HttpResponse.json(ok(categoryPage()))),
    )
    renderPage()

    expect(await screen.findByText('Electronics')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /create category/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /open menu/i })).not.toBeInTheDocument()
  })
})

describe('CategoriesPage -- delete 422', () => {
  it('shows the toast and keeps the category row after delete returns 422', async () => {
    server.use(
      http.get(`${BASE}/categories`, () => HttpResponse.json(ok(categoryPage()))),
      http.delete(`${BASE}/categories/1`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Category still has products',
            data: null,
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )
    renderPage()

    expect(await screen.findByText('Electronics')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /open menu/i }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /delete/i }))

    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument())
    const dialog = screen.getByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: /delete/i }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Category still has products')
    })
    expect(screen.getByText('Electronics')).toBeInTheDocument()
  })
})
