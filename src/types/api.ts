/**
 * Shared API types.
 *
 * WHY a central types file?
 * Every response from the backend is wrapped in ApiResponse<T>. Defining these
 * shapes once and importing them everywhere prevents drift between the actual
 * API contract and the TypeScript types that consume it. All models mirror the
 * JSON exactly (snake_case) so there is no mapping layer to maintain.
 *
 * These types come directly from the API contract in contracts/API_CONTRACT.md.
 * Never modify the field names or structure here without a matching change to
 * the backend contract.
 */

// ---------------------------------------------------------------------------
// Response envelope
// ---------------------------------------------------------------------------

/**
 * Universal response wrapper returned by every backend endpoint.
 *
 * The backend always wraps its payload in this envelope, even errors.
 * Service functions unwrap it by returning `res.data.data` so components
 * never see this wrapper -- they receive T directly.
 *
 * @template T - the type of the actual response payload
 */
export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
  timestamp: string
}

/**
 * Paginated response payload, used when the backend returns a page of items.
 *
 * The `page` field is 0-based to match the backend parameter. The `usePagination`
 * hook adapts this to whatever display convention the UI uses.
 *
 * @template T - the type of items in the `content` array
 */
export interface PageResponse<T> {
  content: T[]
  /** Current page index (0-based). */
  page: number
  size: number
  totalElements: number
  totalPages: number
}

// ---------------------------------------------------------------------------
// Error types (RFC 7807 ProblemDetail)
// ---------------------------------------------------------------------------

/**
 * RFC 7807 Problem Details object returned by the backend in `data` when
 * `success` is false. The backend may omit optional fields; the UI should
 * handle their absence gracefully.
 *
 * `fieldErrors` is an extension for validation errors (HTTP 400): a map from
 * field name to its first violation message, e.g.
 * `{ email: "must not be blank", password: "size must be at least 8" }`.
 */
export interface ProblemDetail {
  type?: string
  title: string
  status: number
  detail: string
  instance: string
  fieldErrors?: Record<string, string>
}

/**
 * Discriminated union of error kinds the UI handles.
 *
 * WHY a string union instead of an enum?
 * String literals are narrower (no runtime overhead) and work naturally with
 * TypeScript exhaustiveness checks in switch statements. They are also easier
 * to read in logs and DevTools.
 *
 * | HTTP | Kind           |
 * |------|----------------|
 * | 400  | VALIDATION     |
 * | 401  | UNAUTHENTICATED|
 * | 403  | FORBIDDEN      |
 * | 404  | NOT_FOUND      |
 * | 409  | CONFLICT       |
 * | 422  | BUSINESS_RULE  |
 * | 5xx  | SERVER         |
 * | 0    | NETWORK        |
 */
export type ErrorKind =
  | 'VALIDATION'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'BUSINESS_RULE'
  | 'SERVER'
  | 'NETWORK'

/**
 * Normalised application error.
 *
 * The Axios response interceptor maps every AxiosError to this shape so the
 * rest of the codebase deals with AppError, not raw HTTP errors.
 *
 * WHY not just re-throw AxiosError?
 * AxiosError leaks Axios internals (config, request, response objects) to
 * UI code that should not care about the transport layer. AppError is a clean
 * domain type: components switch on `kind`, display `message`, and optionally
 * apply `fieldErrors` to form fields via React Hook Form's `setError`.
 */
// ---------------------------------------------------------------------------
// RBAC types (mirrored from UserResponse / RoleResponse in the contract)
// ---------------------------------------------------------------------------

/** A single permission assigned to a role. */
export interface PermissionResponse {
  id: number
  resource: string
  action: string
}

/** A role with its assigned permissions, as returned by the backend. */
export interface RoleResponse {
  id: number
  role_name: string
  permissions: PermissionResponse[]
}

export interface AppError {
  kind: ErrorKind
  status: number
  message: string
  /**
   * Present only for VALIDATION errors (HTTP 400).
   * Maps field names to their first validation message.
   * Form components call `setError(field, { message })` for each entry.
   */
  fieldErrors?: Record<string, string>
}
