import { describe, expect, it } from 'vitest'
import { queryClient } from './queryClient'

describe('queryClient defaults', () => {
  it('keeps the query defaults alongside the mutation error handler', () => {
    const { queries, mutations } = queryClient.getDefaultOptions()

    expect(queries).toMatchObject({ staleTime: 60_000, retry: 1 })
    expect(mutations?.onError).toBeTypeOf('function')
  })
})
