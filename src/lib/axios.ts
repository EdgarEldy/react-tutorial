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
 * Request flow:
 *   Component -> TanStack Query hook -> service function -> Axios instance
 *                                                              |
 *                                           Request interceptor: add Bearer token
 *                                                              |
 *                                             Backend returns response or error
 *                                                              |
 *                                           Response error interceptor:
 *                                             AxiosError -> AppError (via errorMapper)
 *                                             401 -> clear session, redirect to /login
 */

import axios, { type AxiosError } from 'axios'
import { mapAxiosError } from './errorMapper'
import { useAuthStore } from '@/stores/auth.store'

/**
 * Base URL for all API calls.
 * In development, Vite proxies this prefix to http://localhost:8080
 * via the proxy config in vite.config.ts.
 * In production the same prefix is served by nginx (see nginx.conf).
 */
const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api/v1'

/**
 * Authenticated Axios instance.
 * - Request interceptor: injects `Authorization: Bearer <token>` from localStorage.
 * - Response error interceptor: maps AxiosError -> AppError; handles 401 by
 *   clearing the session and redirecting to /login.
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
 * The response error interceptor is attached so errors are still normalised
 * to AppError -- but 401 on this instance does NOT redirect to /login.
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

// ---------------------------------------------------------------------------
// Response error interceptor (authenticated instance only).
// Every error from the api instance goes through here and is converted from
// an AxiosError to an AppError before being re-thrown.
//
// Special case: 401 means the session is no longer valid. We clear it and
// redirect to /login, preserving the current URL as a returnUrl query param
// so the user is taken back to their original destination after re-login.
// ---------------------------------------------------------------------------
api.interceptors.response.use(
  // Pass successful responses through unchanged.
  (response) => response,
  (error: AxiosError) => {
    const appError = mapAxiosError(error)

    if (appError.kind === 'UNAUTHENTICATED') {
      // Clear the session. clearToken removes the JWT from localStorage and
      // resets all Zustand auth state.
      useAuthStore.getState().clearToken()

      // Redirect to /login. We use window.location rather than the React Router
      // navigate() function here because: (a) the interceptor is not a React
      // component and cannot call hooks, and (b) a full navigation clears any
      // pending query state, which is desirable after an auth failure.
      const returnUrl = encodeURIComponent(window.location.pathname + window.location.search)
      window.location.href = `/login?returnUrl=${returnUrl}`
    }

    // Re-throw as AppError so TanStack Query catches it and surfaces it to
    // the component via useQuery's error / useMutation's onError.
    return Promise.reject(appError)
  },
)

// ---------------------------------------------------------------------------
// Response error interceptor (public instance).
// Same error normalisation, but NO session clear and NO redirect.
// A 401 from POST /auth/login means wrong credentials; the LoginPage
// handles it inline and must NOT be redirected away.
// ---------------------------------------------------------------------------
publicApi.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const appError = mapAxiosError(error)
    return Promise.reject(appError)
  },
)
