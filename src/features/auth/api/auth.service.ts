/**
 * Auth service -- Axios wrappers for all /api/v1/auth endpoints.
 *
 * WHY a service layer?
 * Components and hooks must never call Axios directly. The service is the only
 * file that knows about the endpoint URLs, the envelope unwrapping logic, and
 * which Axios instance to use (publicApi vs api).
 *
 * Key distinction between instances:
 * - publicApi: login, register, activate, forgot/reset password -- no auth header.
 *   Using the authenticated `api` instance here would cause 401 errors from an
 *   expired token to redirect the user away from the login page.
 * - api: logout, refreshToken, getCurrentUser -- require a valid JWT.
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
// Public auth endpoints (publicApi -- no Authorization header)
// ---------------------------------------------------------------------------

/**
 * Authenticate a user and receive a JWT pair.
 *
 * WHY publicApi instead of api?
 * A 401 from the `api` instance triggers session clear + redirect to /login,
 * which would put the user in an infinite redirect loop from the login page.
 * publicApi's error interceptor normalises to AppError but does NOT redirect.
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
 * Register a new user account.
 *
 * The account is created in a disabled state. The backend sends a 6-digit
 * OTP to the provided email. The user must call activateAccount() with that
 * code to enable their account.
 *
 * Returns 422 if the username or email is already taken (BUSINESS_RULE kind).
 *
 * @param body - Registration form data including password confirmation
 * @returns UserResponse of the newly created (disabled) account
 */
export async function register(body: RegisterRequest): Promise<UserResponse> {
  const res = await publicApi.post<ApiResponse<UserResponse>>('/auth/register', body)
  return res.data.data
}

/**
 * Activate an account using the 6-digit OTP sent to the user's email.
 *
 * Returns 400 on invalid or expired code (VALIDATION kind). The UI shows
 * the backend message inline and keeps the form open.
 *
 * @param body - Email and 6-digit activation code
 * @returns Updated UserResponse with enabled: true
 */
export async function activateAccount(body: ActivateAccountRequest): Promise<UserResponse> {
  const res = await publicApi.post<ApiResponse<UserResponse>>('/auth/activate-account', body)
  return res.data.data
}

/**
 * Request a password-reset email.
 *
 * The backend always returns 200 regardless of whether the email exists, to
 * prevent user enumeration. The UI always shows the same neutral confirmation.
 *
 * @param body - Email address to send the reset link to
 * @returns void (no meaningful payload)
 */
export async function forgotPassword(body: ForgotPasswordRequest): Promise<void> {
  await publicApi.post<ApiResponse<null>>('/auth/forgot-password', body)
}

/**
 * Reset a password using the token from the email link.
 *
 * The token is a query parameter, not a request body field. Returns 400 if
 * the token is invalid or expired.
 *
 * @param token - Reset token from the query string (?token=...)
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
// Authenticated auth endpoints (api instance -- requires a valid JWT)
// ---------------------------------------------------------------------------

/**
 * Blacklist the current JWT server-side and end the session.
 *
 * WHY call the backend even if the token is locally cleared?
 * Without the server-side blacklist call, the token would still be valid until
 * it expires. Any copy of the token (e.g. from a browser history) could be
 * reused. The backend invalidates the token's jti claim on this call.
 *
 * The caller (auth store or useLogout hook) must call clearToken() even if
 * this call fails, to ensure the local session is always cleared.
 *
 * @returns void
 */
export async function logout(): Promise<void> {
  await api.post<ApiResponse<null>>('/auth/logout')
}

/**
 * Exchange a refresh token for a new access token.
 *
 * The refresh token is passed as the Authorization header. The api instance
 * always reads the token from localStorage, so the caller must have stored
 * the refresh token there before calling this function.
 *
 * @returns New AuthResponse with a fresh access_token
 */
export async function refreshToken(): Promise<AuthResponse> {
  const res = await api.post<ApiResponse<AuthResponse>>('/auth/refresh-token')
  return res.data.data
}

/**
 * Load the authenticated user's profile from the server.
 *
 * Called right after login and during session restore on app startup.
 * The result is stored in the Zustand auth store via setCurrentUser().
 *
 * @returns UserResponse of the currently authenticated user
 */
export async function getCurrentUser(): Promise<UserResponse> {
  const res = await api.get<ApiResponse<UserResponse>>('/auth/me')
  return res.data.data
}

/**
 * Update the authenticated user's profile (username and/or email).
 *
 * Returns 422 if the new username or email is already in use by another account.
 *
 * @param id - The user's id from currentUser
 * @param body - Fields to update (both are optional)
 * @returns Updated UserResponse
 */
export async function updateProfile(id: number, body: UpdateProfileRequest): Promise<UserResponse> {
  const res = await api.put<ApiResponse<UserResponse>>(`/users/${id}`, body)
  return res.data.data
}
