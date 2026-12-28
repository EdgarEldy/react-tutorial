import { render, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { useAuthStore } from '@/stores/auth.store'
import { App } from './index'

const user = { id: 1, first_name: 'Ada', last_name: 'L', username: 'ada', email: 'ada@x.io', roles: [] }
const server = setupServer(
  http.get('/api/v1/auth/me', () => HttpResponse.json({ success: true, message: 'OK', data: user, timestamp: '' })),
)

beforeAll(() => server.listen({ onUnhandledFrame: 'warn' }))
afterAll(() => server.close())

describe('App', () => {
  it('loads the profile of a restored session', async () => {
    useAuthStore.setState({ token: 'restored.token.value', isAuthenticated: true, currentUser: null })

    render(<App />)

    await waitFor(() => expect(useAuthStore.getState().currentUser?.username).toBe('ada'))
  })
})
