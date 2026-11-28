import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

import { CustomerFormDialog } from './CustomerFormDialog'
import type { ApiResponse } from '@/types/api'
import type { CustomerResponse } from '../types'

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'OK', data, timestamp: new Date().toISOString() }
}

const CUSTOMER: CustomerResponse = {
  id: 5,
  first_name: 'Ada',
  last_name: 'Lovelace',
  telephone: '+44 1234 567890',
  email: 'ada@example.com',
  address: 'London',
  products: [],
  total: 0,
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
  customer: CustomerResponse | null,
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
      <CustomerFormDialog open={true} onClose={onClose} customer={customer} />
    </QueryClientProvider>,
  )
  return { onClose }
}

async function fillValidCreateForm(): Promise<void> {
  await userEvent.type(screen.getByRole('textbox', { name: /first name/i }), 'Ada')
  await userEvent.type(screen.getByRole('textbox', { name: /last name/i }), 'Lovelace')
  await userEvent.type(screen.getByRole('textbox', { name: /telephone/i }), '+44 1234 567890')
  await userEvent.type(screen.getByRole('textbox', { name: /email/i }), 'ada@example.com')
  await userEvent.type(screen.getByRole('textbox', { name: /address/i }), 'London')
}

describe('CustomerFormDialog -- fields and modes', () => {
  it('renders the five create fields', () => {
    renderDialog(null)

    expect(screen.getByRole('heading', { name: /create customer/i })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /first name/i })).toHaveValue('')
    expect(screen.getByRole('textbox', { name: /last name/i })).toHaveValue('')
    expect(screen.getByRole('textbox', { name: /telephone/i })).toHaveValue('')
    expect(screen.getByRole('textbox', { name: /email/i })).toHaveValue('')
    expect(screen.getByRole('textbox', { name: /address/i })).toHaveValue('')
  })

  it('pre-fills all five fields in edit mode', () => {
    renderDialog(CUSTOMER)

    expect(screen.getByRole('heading', { name: /edit customer/i })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /first name/i })).toHaveValue('Ada')
    expect(screen.getByRole('textbox', { name: /last name/i })).toHaveValue('Lovelace')
    expect(screen.getByRole('textbox', { name: /telephone/i })).toHaveValue('+44 1234 567890')
    expect(screen.getByRole('textbox', { name: /email/i })).toHaveValue('ada@example.com')
    expect(screen.getByRole('textbox', { name: /address/i })).toHaveValue('London')
  })

  it('blocks submission when required fields are empty', async () => {
    renderDialog(null)

    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByText(/first name is required/i)).toBeInTheDocument()
  })

  it('blocks an invalid telephone number with the regex message', async () => {
    renderDialog(null)
    await fillValidCreateForm()
    const telephone = screen.getByRole('textbox', { name: /telephone/i })
    await userEvent.clear(telephone)
    await userEvent.type(telephone, 'letters')

    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByText(/enter a valid telephone number/i)).toBeInTheDocument()
  })

  it('disables submit while a create request is pending', async () => {
    server.use(
      http.post(`${BASE}/customers`, () => new Promise<never>(() => undefined)),
    )
    renderDialog(null)
    await fillValidCreateForm()

    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByRole('button', { name: /saving/i })).toBeDisabled()
  })
})

describe('CustomerFormDialog -- server errors', () => {
  it('maps fieldErrors onto fields after 400 validation', async () => {
    server.use(
      http.post(`${BASE}/customers`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Validation failed',
            data: {
              title: 'Validation failed',
              status: 400,
              detail: 'Input validation error',
              instance: '/api/v1/customers',
              fieldErrors: { email: 'Email must be valid' },
            },
            timestamp: '',
          },
          { status: 400 },
        ),
      ),
    )
    renderDialog(null)
    await fillValidCreateForm()

    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByText('Email must be valid')).toBeInTheDocument()
  })

  it('shows a 422 duplicate email inline and keeps the dialog open', async () => {
    server.use(
      http.post(`${BASE}/customers`, () =>
        HttpResponse.json(
          {
            success: false,
            message: 'Email already exists',
            data: {
              title: 'Business rule violation',
              status: 422,
              detail: 'Email already exists',
              instance: '/api/v1/customers',
            },
            timestamp: '',
          },
          { status: 422 },
        ),
      ),
    )
    const { onClose } = renderDialog(null)
    await fillValidCreateForm()

    await userEvent.click(screen.getByRole('button', { name: /^create$/i }))

    expect(await screen.findByText('Email already exists')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /create customer/i })).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('updates a customer and closes after success', async () => {
    server.use(
      http.put(`${BASE}/customers/5`, () =>
        HttpResponse.json(ok({ ...CUSTOMER, address: 'Oxford' })),
      ),
    )
    const { onClose } = renderDialog(CUSTOMER)
    const address = screen.getByRole('textbox', { name: /address/i })
    await userEvent.clear(address)
    await userEvent.type(address, 'Oxford')

    await userEvent.click(screen.getByRole('button', { name: /save changes/i }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  })
})
