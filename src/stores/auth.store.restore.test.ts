import { beforeEach, describe, expect, it, vi } from 'vitest'

/** Builds an unsigned JWT whose expiry is `exp` seconds since the epoch. */
function tokenExpiringAt(exp: number): string {
  const payload = btoa(JSON.stringify({ sub: 'ada', roles: ['ADMIN'], permissions: [], exp, jti: '1' }))
  return `header.${payload}.signature`
}

beforeEach(() => {
  localStorage.clear()
  // a fresh module instance creates a fresh store, like a page reload
  vi.resetModules()
})

describe('session restore', () => {
  it('is signed in as soon as the store is created with a valid token', async () => {
    localStorage.setItem('token', tokenExpiringAt(Date.now() / 1000 + 3600))

    const { useAuthStore } = await import('./auth.store')

    expect(useAuthStore.getState()).toMatchObject({ isAuthenticated: true, isAdmin: true })
  })

  it('drops an expired token', async () => {
    localStorage.setItem('token', tokenExpiringAt(1))

    const { useAuthStore } = await import('./auth.store')

    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(localStorage.getItem('token')).toBeNull()
  })
})
