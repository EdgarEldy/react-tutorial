import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { RouteError } from './RouteError'

/** Component that fails on render. */
function Broken(): never {
  throw new Error('boom')
}

describe('RouteError', () => {
  it('reports a crash as an error, not as a 404', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const router = createMemoryRouter([{ path: '/', element: <Broken />, errorElement: <RouteError /> }])

    render(<RouterProvider router={router} />)

    expect(await screen.findByText('Something went wrong')).toBeTruthy()
    vi.restoreAllMocks()
  })
})
