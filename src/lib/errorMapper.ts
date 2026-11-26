/**
 * Error mapper -- converts AxiosError to AppError.
 *
 * WHY a dedicated mapper?
 * The Axios interceptor in src/lib/axios.ts receives raw AxiosError objects.
 * The UI needs a normalised, transport-agnostic AppError so components can
 * switch on `kind` without knowing anything about Axios. This mapper is a
 * pure function that is easy to unit-test with every HTTP status code.
 *
 * Data flow:
 *   AxiosError (from Axios interceptor)
 *     -> mapAxiosError()
 *       -> AppError { kind, status, message, fieldErrors? }
 *         -> thrown by the interceptor
 *           -> caught by TanStack Query as a query/mutation error
 *             -> handled by components or the global onError handler
 */

import type { AxiosError } from 'axios'
import type { ApiResponse, AppError, ErrorKind, ProblemDetail } from '@/types/api'

/**
 * Map an HTTP status code to an ErrorKind.
 *
 * The mapping follows the API contract exactly:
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
 *
 * @param status - HTTP status code (use 0 for network errors)
 * @returns ErrorKind
 */
export function mapStatusToKind(status: number): ErrorKind {
  if (status === 0) return 'NETWORK'
  if (status === 400) return 'VALIDATION'
  if (status === 401) return 'UNAUTHENTICATED'
  if (status === 403) return 'FORBIDDEN'
  if (status === 404) return 'NOT_FOUND'
  if (status === 409) return 'CONFLICT'
  if (status === 422) return 'BUSINESS_RULE'
  // 5xx and any unrecognised status -> SERVER error
  return 'SERVER'
}

/**
 * Extract a human-readable error message from the response body.
 *
 * The backend can return the message in two places:
 * 1. `ApiResponse.message` -- the outer envelope's message field.
 * 2. `ProblemDetail.detail` -- the RFC 7807 detail string in `ApiResponse.data`.
 *
 * We prefer the outer message because it is written for end-users. The
 * ProblemDetail detail is used as a fallback. If neither is available (e.g.
 * the server sent an empty body or an HTML error page), we return a generic
 * message based on the status code.
 *
 * @param responseData - Parsed response body (may be null/undefined)
 * @param status - HTTP status code for the generic fallback
 * @returns User-facing error message string
 */
function extractMessage(responseData: unknown, status: number): string {
  if (responseData !== null && responseData !== undefined && typeof responseData === 'object') {
    // Check for ApiResponse.message (outer envelope)
    const envelope = responseData as Partial<ApiResponse<ProblemDetail>>
    if (typeof envelope.message === 'string' && envelope.message.length > 0) {
      return envelope.message
    }
    // Check for ProblemDetail.detail inside ApiResponse.data
    if (envelope.data && typeof (envelope.data as Partial<ProblemDetail>).detail === 'string') {
      const detail = (envelope.data as ProblemDetail).detail
      if (detail.length > 0) return detail
    }
  }

  // Generic fallback messages per status category
  if (status === 0) return 'Unable to connect. Please check your internet connection.'
  if (status === 400) return 'The form contains validation errors. Please review and try again.'
  if (status === 401) return 'Your session has expired. Please log in again.'
  if (status === 403) return 'You do not have permission to perform this action.'
  if (status === 404) return 'The requested resource was not found.'
  if (status === 409) return 'This item was modified by someone else. Please reload and try again.'
  if (status === 422) return 'The request violates a business rule.'
  return 'An unexpected server error occurred. Please try again later.'
}

/**
 * Extract field-level validation errors from the response.
 *
 * Present only on HTTP 400 responses. The backend embeds them in
 * `ApiResponse.data.fieldErrors` as `Record<string, string>`.
 * Returns undefined for all other status codes.
 *
 * @param responseData - Parsed response body
 * @param status - HTTP status code
 * @returns fieldErrors record, or undefined
 */
function extractFieldErrors(
  responseData: unknown,
  status: number,
): Record<string, string> | undefined {
  if (status !== 400) return undefined
  if (responseData !== null && responseData !== undefined && typeof responseData === 'object') {
    const envelope = responseData as Partial<ApiResponse<ProblemDetail>>
    if (envelope.data && typeof envelope.data === 'object') {
      const problemDetail = envelope.data as Partial<ProblemDetail>
      if (problemDetail.fieldErrors && typeof problemDetail.fieldErrors === 'object') {
        return problemDetail.fieldErrors as Record<string, string>
      }
    }
  }
  return undefined
}

/**
 * Convert an AxiosError to a typed AppError.
 *
 * This is the single place where the HTTP transport layer meets the domain
 * error model. After this function runs, nothing in the UI needs to know
 * that Axios was involved.
 *
 * Network errors (no response at all) get status 0 and kind NETWORK.
 * HTTP errors (server replied with 4xx or 5xx) are mapped by status code.
 *
 * @param error - The AxiosError thrown by Axios
 * @returns AppError with kind, status, message and optional fieldErrors
 */
export function mapAxiosError(error: AxiosError): AppError {
  // A network error has no response object (server unreachable, DNS failure, etc.)
  if (!error.response) {
    return {
      kind: 'NETWORK',
      status: 0,
      message: 'Unable to connect. Please check your internet connection.',
    }
  }

  const { status, data } = error.response
  const kind = mapStatusToKind(status)
  const message = extractMessage(data, status)
  const fieldErrors = extractFieldErrors(data, status)

  return {
    kind,
    status,
    message,
    // fieldErrors is omitted from the object when undefined so callers can
    // safely check `if (error.fieldErrors)` without dealing with undefined keys
    ...(fieldErrors ? { fieldErrors } : {}),
  }
}
