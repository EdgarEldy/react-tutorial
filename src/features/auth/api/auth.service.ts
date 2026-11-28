/**
 * Auth service: Axios wrappers for all /api/v1/auth endpoints.
 *
 * WHY a service layer?
 * Components and hooks must never call Axios directly. The service is the only
 * file that knows about the endpoint URLs, the envelope unwrapping logic, and
 * which Axios instance to use (publicApi vs api).
 *
 * Key distinction between instances:
 * - publicApi: login, register, activate, forgot/reset password (no auth header).
 *   Using the authenticated `api` instance here would cause 401 errors from an
 *   expired token to redirect the user away from the login page.
 * - api: logout, refreshToken, getCurrentUser (require a valid JWT).
 *
 * All service functions return the inner data (ApiResponse<T>.data), never
 * the full envelope. Components and hooks receive typed domain objects.
 *
 * Services NEVER call toast, navigate, or any other UI side-effect. That
 * responsibility belongs to the calling hook's onSuccess/onError callbacks.
 */

import { api, publicApi } from '@/lib/axios'
import type { ApiResponse } from '@/types/api'
import type {
  ActivateAccountRequest,
  AuthResponse,
  ForgotPasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
  UpdateProfileRequest,
  UserResponse,
} from '../types'

// ---------------------------------------------------------------------------
// Public auth endpoints (publicApi: no Authorization header)
// ---------------------------------------------------------------------------

/**
 * Authenticate via POST /auth/login using publicApi to avoid the 401-triggered
 * session-clear redirect that the authenticated api instance would cause.
 *
 * @param body - Email and password credentials
 * @returns AuthResponse with access_token and refresh_token
 */
export async function login(body: LoginRequest): Promise<AuthResponse> {
  const res = await publicApi.post<ApiResponse<AuthResponse>>('/auth/login', body)
  // Unwrap the ApiResponse envelope: components receive AuthResponse directly.
  return res.data.data
}

/**
 * Register a new user; account is created disabled until the email OTP is
 * confirmed via activateAccount(). Returns 422 if username or email is taken.
 *
 * @param body - Registration form data including password confirmation
 * @returns UserResponse of the newly created (disabled) account
 */
export async function register(body: RegisterRequest): Promise<UserResponse> {
  const res = await publicApi.post<ApiResponse<UserResponse>>('/auth/register', body)
  return res.data.data
}

/**
 * Activate a disabled account with the 6-digit OTP from the registration email.
 * Returns 400 (VALIDATION) when the code is invalid or expired.
 *
 * @param body - Email and 6-digit activation code
 * @returns Updated UserResponse with enabled: true
 */
export async function activateAccount(body: ActivateAccountRequest): Promise<UserResponse> {
  const res = await publicApi.post<ApiResponse<UserResponse>>('/auth/activate-account', body)
  return res.data.data
}

/**
 * Request a password-reset email. The backend always returns 200 regardless
 * of whether the address exists, to prevent user enumeration.
 *
 * @param body - Email address to send the reset link to
 * @returns void (no meaningful payload)
 */
export async function forgotPassword(body: ForgotPasswordRequest): Promise<void> {
  await publicApi.post<ApiResponse<null>>('/auth/forgot-password', body)
}

/**
 * Reset a password using the one-time token from the email link.
 * Token is a query param (?token=), not a body field. Returns 400 if expired.
 *
 * @param token - Reset token from the query string
 * @param body - New password and confirmation
 * @returns void (no meaningful payload)
 */
export async function resetPassword(token: string, body: ResetPasswordRequest): Promise<void> {
  // The token is passed as a query param, not in the body, per the API contract.
  await publicApi.post<ApiResponse<null>>('/auth/reset-password', body, {
    params: { token },
  })
}

// ---------------------------------------------------------------------------
// Authenticated auth endpoints (api instance: requires a valid JWT)
// ---------------------------------------------------------------------------

/**
 * Blacklist the current JWT server-side. The caller must always call
 * clearToken() after this, even on failure, to avoid a stuck session.
 *
 * @returns void
 */
export async function logout(): Promise<void> {
  await api.post<ApiResponse<null>>('/auth/logout')
}

/**
 * Exchange the refresh token (read from localStorage by the api instance)
 * for a new access_token.
 *
 * @returns New AuthResponse with a fresh access_token
 */
export async function refreshToken(): Promise<AuthResponse> {
  const res = await api.post<ApiResponse<AuthResponse>>('/auth/refresh-token')
  return res.data.data
}

/**
 * Load the authenticated user's profile; called after login and on session
 * restore. The result is stored in Zustand via setCurrentUser().
 *
 * @returns UserResponse of the currently authenticated user
 */
export async function getCurrentUser(): Promise<UserResponse> {
  const res = await api.get<ApiResponse<UserResponse>>('/auth/me')
  return res.data.data
}

/**
 * Update the user's profile; returns 422 (BUSINESS_RULE) when the new
 * username or email is already taken by another account.
 * @param id - The user's numeric id
 * @param body - Fields to update (username and/or email, both optional)
 * @returns Updated UserResponse
 */
export async function updateProfile(id: number, body: UpdateProfileRequest): Promise<UserResponse> {
  const res = await api.put<ApiResponse<UserResponse>>(`/users/${id}`, body)
  return res.data.data
}
