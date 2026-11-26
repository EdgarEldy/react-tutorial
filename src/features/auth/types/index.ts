/**
 * Auth feature TypeScript interfaces.
 *
 * WHY a types/ folder per feature?
 * Keeping types next to the feature that uses them avoids circular imports and
 * makes it obvious where the type contract lives. These interfaces mirror the
 * API contract in contracts/API_CONTRACT.md exactly -- snake_case field names
 * and all -- so there is no mapping layer between network and UI.
 *
 * Rules:
 * - Request types are the bodies we SEND to the backend.
 * - Response types are what we RECEIVE from the backend (after unwrapping ApiResponse<T>).
 * - UserResponse is shared with the users feature but re-exported here for
 *   convenience (auth.service.ts uses it for getCurrentUser).
 */

// ---------------------------------------------------------------------------
// Request bodies (sent by the client)
// ---------------------------------------------------------------------------

/**
 * Body for POST /api/v1/auth/register.
 * Creates a disabled account; the user must activate it with the OTP sent by email.
 */
export interface RegisterRequest {
  first_name: string
  last_name: string
  username: string
  email: string
  password: string
  /** Must equal `password`; validated client-side by the Zod schema. */
  confirm_password: string
}

/**
 * Body for POST /api/v1/auth/activate-account.
 * The activation_code is a 6-digit numeric OTP sent to the user's email.
 */
export interface ActivateAccountRequest {
  email: string
  /** Exactly 6 digits; validated by the Zod schema with z.string().length(6).regex(/^\d+$/). */
  activation_code: string
}

/**
 * Body for POST /api/v1/auth/login.
 * On 401, the server message is shown inline -- no redirect.
 */
export interface LoginRequest {
  email: string
  password: string
}

/**
 * Body for POST /api/v1/auth/forgot-password.
 * Always returns 200; the UI always shows the same neutral message.
 */
export interface ForgotPasswordRequest {
  email: string
}

/**
 * Body for POST /api/v1/auth/reset-password?token=<query param>.
 * The token comes from the URL; new_password and confirm_password are in the body.
 */
export interface ResetPasswordRequest {
  new_password: string
  /** Must equal `new_password`; validated client-side. */
  confirm_password: string
}

/**
 * Body for PUT /api/v1/users/{id}.
 * Both fields are optional -- send only the fields that changed.
 */
export interface UpdateProfileRequest {
  username?: string
  email?: string
}

// ---------------------------------------------------------------------------
// Response payloads (received from the backend, inside ApiResponse<T>.data)
// ---------------------------------------------------------------------------

/**
 * Returned by POST /api/v1/auth/login and POST /api/v1/auth/refresh-token.
 * Store access_token in localStorage; the token type is always "Bearer".
 */
export interface AuthResponse {
  access_token: string
  token_type: string
  refresh_token: string
  /** Lifetime in seconds. Used to decide when to proactively refresh. */
  expires_in: number
}

/**
 * Returned by GET /api/v1/auth/me, POST /register, POST /activate-account,
 * and all /users endpoints.
 *
 * WHY include roles here?
 * The /auth/me endpoint returns the user's profile along with assigned roles.
 * The UI uses the JWT claims for access control, but the profile page shows
 * the roles from /auth/me for display purposes.
 */
export interface UserResponse {
  id: number
  first_name: string
  last_name: string
  username: string
  email: string
  enabled: boolean
  account_locked: boolean
  /** Roles assigned to this user, each with its permissions list. */
  roles: import('@/types/api').RoleResponse[]
}
