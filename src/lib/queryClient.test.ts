import { describe, expect, it } from 'vitest'
import { queryClient } from './queryClient'
import { useAuthStore } from '@/stores/auth.store'

describe('queryClient defaults', () => {
  it('keeps the query defaults alongside the mutation error handler', () => {
    const { queries, mutations } = queryClient.getDefaultOptions()

    expect(queries).toMatchObject({ staleTime: 60_000, retry: 1 })
    expect(mutations?.onError).toBeTypeOf('function')
  })
})

describe('queryClient and the session', () => {
  it('empties the cache when the user signs out', () => {
    useAuthStore.setState({ token: 'a.b.c' })
    queryClient.setQueryData(['cart'], { total: 10 })

    useAuthStore.getState().clearToken()

    expect(queryClient.getQueryData(['cart'])).toBeUndefined()
  })
})
