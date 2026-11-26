/**
 * Axios instance configuration.
 *
 * WHY two instances?
 * The `api` instance adds an Authorization header on every request so
 * authenticated endpoints never need to pass the token manually.
 * The `publicApi` instance sends no header at all -- it is used for login,
 * register, forgot-password and activate-account. If the authenticated
 * instance were used for login, a 401 response from the login endpoint would
 * trigger the session-clear redirect, creating an infinite loop.
 *
 * The error interceptor (added in a later step, after errorMapper.ts exists)
 * converts AxiosError -> AppError and handles the 401 redirect globally.
 */

import axios from 'axios'

/**
 * Base URL for all API calls.
 * In development, Vite proxies this prefix to http://localhost:8080
 * via the proxy config in vite.config.ts.
 * In production the same prefix is served by nginx (see nginx.conf).
 */
const BASE_URL = import.meta.env.VITE_API_BASE_URL as string ?? '/api/v1'

/**
 * Authenticated Axios instance.
 * Request interceptor injects `Authorization: Bearer <token>` from
 * localStorage. Response interceptor (wired in a later step) maps
 * AxiosError -> AppError and handles 401 by clearing the session.
 *
 * Use this instance for every endpoint that requires a valid JWT.
 */
export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

/**
 * Public (unauthenticated) Axios instance.
 * Sends no Authorization header. Used for auth endpoints where adding a
 * stale/invalid token would produce misleading 401 errors.
 *
 * @example
 *   publicApi.post('/auth/login', { email, password })
 */
export const publicApi = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

// ---------------------------------------------------------------------------
// Request interceptor: inject the Bearer token on every api call.
// Using a request interceptor instead of a default header means the token is
// always read fresh from localStorage, so a token refresh is picked up
// automatically without recreating the instance.
// ---------------------------------------------------------------------------
api.interceptors.request.use((config) => {
  // localStorage is the agreed storage for the JWT (see auth.store.ts)
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// NOTE: The response error interceptor (AxiosError -> AppError, 401 redirect)
// is wired in src/lib/axios.ts after src/lib/errorMapper.ts and
// src/types/api.ts exist. See the "complete with error interceptor" task.
