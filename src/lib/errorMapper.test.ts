/**
 * Tests for src/lib/errorMapper.ts
 *
 * WHY these tests?
 * The error mapper is the boundary between Axios transport errors and the
 * domain AppError model that the entire UI depends on. Every HTTP status code
 * must produce the correct ErrorKind so that components can branch on `kind`
 * without knowing anything about HTTP. These tests pin that mapping and guard
 * against regressions when the backend adds new error codes.
 */

import { describe, it, expect } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { mapAxiosError, mapStatusToKind } from './errorMapper'
import type { ApiResponse, ProblemDetail } from '@/types/api'

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

/**
 * Build a minimal AxiosError that carries an HTTP response.
 * Only `status` and `data` are relevant to the mapper; other fields satisfy the type.
 */
function makeHttpError(status: number, data: unknown): AxiosError {
  // AxiosHeaders is the concrete implementation of the headers type Axios expects.
  const headers = new AxiosHeaders()
  // InternalAxiosRequestConfig requires `headers`; all other fields are optional.
  const config: InternalAxiosRequestConfig = { headers }
  const response: AxiosResponse<unknown> = {
    status,
    data,
    statusText: 'Error',
    headers,
    config,
  }
  // The second arg is the Axios error code (not the HTTP status code).
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, response)
}

/**
 * Build an AxiosError that has no response object.
 * This simulates a DNS failure or a server that is unreachable.
 */
function makeNetworkError(): AxiosError {
  const headers = new AxiosHeaders()
  const config: InternalAxiosRequestConfig = { headers }
  // Passing undefined for response means error.response will be undefined.
  return new AxiosError('Network Error', 'ERR_NETWORK', config, null, undefined)
}

/**
 * Build a typed ApiResponse envelope with a given outer message and an
 * optional ProblemDetail nested in `data`.
 *
 * The backend always wraps its payload (or its error) in this envelope, so
 * test data must mirror that structure for extractMessage to work correctly.
 */
function makeEnvelope(
  message: string,
  problemDetail?: ProblemDetail,
): ApiResponse<ProblemDetail | null> {
  return {
    success: false,
    message,
    data: problemDetail ?? null,
    timestamp: '2024-01-01T00:00:00Z',
  }
}

// ---------------------------------------------------------------------------
// mapStatusToKind -- one test per documented status code
// ---------------------------------------------------------------------------

describe('mapStatusToKind', () => {
  it('maps 0 to NETWORK', () => {
    expect(mapStatusToKind(0)).toBe('NETWORK')
  })

  it('maps 400 to VALIDATION', () => {
    expect(mapStatusToKind(400)).toBe('VALIDATION')
  })

  it('maps 401 to UNAUTHENTICATED', () => {
    expect(mapStatusToKind(401)).toBe('UNAUTHENTICATED')
  })

  it('maps 403 to FORBIDDEN', () => {
    expect(mapStatusToKind(403)).toBe('FORBIDDEN')
  })

  it('maps 404 to NOT_FOUND', () => {
    expect(mapStatusToKind(404)).toBe('NOT_FOUND')
  })

  it('maps 409 to CONFLICT', () => {
    expect(mapStatusToKind(409)).toBe('CONFLICT')
  })

  it('maps 422 to BUSINESS_RULE', () => {
    expect(mapStatusToKind(422)).toBe('BUSINESS_RULE')
  })

  it('maps 500 to SERVER', () => {
    expect(mapStatusToKind(500)).toBe('SERVER')
  })

  it('maps any unrecognised 5xx to SERVER', () => {
    expect(mapStatusToKind(503)).toBe('SERVER')
  })
})

// ---------------------------------------------------------------------------
// mapAxiosError -- network error (no response object)
// ---------------------------------------------------------------------------

describe('mapAxiosError -- network error', () => {
  it('returns kind NETWORK with status 0 when there is no HTTP response', () => {
    const result = mapAxiosError(makeNetworkError())
    expect(result.kind).toBe('NETWORK')
    expect(result.status).toBe(0)
  })

  it('returns a human-readable message for the network error', () => {
    const result = mapAxiosError(makeNetworkError())
    expect(result.message.length).toBeGreaterThan(0)
  })

  it('does not include fieldErrors for a network error', () => {
    const result = mapAxiosError(makeNetworkError())
    expect(result.fieldErrors).toBeUndefined()
  })
})

// ---------------------------------------------------------------------------
// mapAxiosError -- HTTP status -> kind (parametric)
// ---------------------------------------------------------------------------

describe('mapAxiosError -- kind mapping for each HTTP status', () => {
  // Using it.each keeps every status code visible in the test report.
  it.each([
    [400, 'VALIDATION'],
    [401, 'UNAUTHENTICATED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [422, 'BUSINESS_RULE'],
    [500, 'SERVER'],
  ] as Array<[number, string]>)(
    'HTTP %i produces kind %s',
    (status, expectedKind) => {
      const result = mapAxiosError(makeHttpError(status, null))
      expect(result.kind).toBe(expectedKind)
      expect(result.status).toBe(status)
    },
  )
})

// ---------------------------------------------------------------------------
// mapAxiosError -- message extraction priority
// ---------------------------------------------------------------------------

describe('mapAxiosError -- message extraction', () => {
  it('prefers ApiResponse.message over ProblemDetail.detail', () => {
    // Both fields are present; the outer envelope message takes priority.
    const problemDetail: ProblemDetail = {
      title: 'Error',
      status: 422,
      detail: 'Detail message that should not be used',
      instance: '/api/v1/test',
    }
    const data = makeEnvelope('Outer message wins', problemDetail)
    const result = mapAxiosError(makeHttpError(422, data))
    expect(result.message).toBe('Outer message wins')
  })

  it('falls back to ProblemDetail.detail when ApiResponse.message is empty', () => {
    // Empty outer message -- detail should be surfaced instead.
    const problemDetail: ProblemDetail = {
      title: 'Error',
      status: 422,
      detail: 'Business rule violated',
      instance: '/api/v1/test',
    }
    const data = makeEnvelope('', problemDetail)
    const result = mapAxiosError(makeHttpError(422, data))
    expect(result.message).toBe('Business rule violated')
  })

  it('returns a non-empty generic fallback when neither message field is present', () => {
    // Null body (e.g. 500 from a proxy before the app server starts).
    const result = mapAxiosError(makeHttpError(500, null))
    expect(result.message.length).toBeGreaterThan(0)
  })

  it('includes "not found" in the generic 404 fallback message', () => {
    const result = mapAxiosError(makeHttpError(404, null))
    // The exact string is an implementation detail; "not found" is the invariant.
    expect(result.message.toLowerCase()).toContain('not found')
  })
})

// ---------------------------------------------------------------------------
// mapAxiosError -- fieldErrors
// ---------------------------------------------------------------------------

describe('mapAxiosError -- fieldErrors', () => {
  it('extracts fieldErrors from a 400 response', () => {
    const problemDetail: ProblemDetail = {
      title: 'Validation Error',
      status: 400,
      detail: 'Validation failed',
      instance: '/api/v1/test',
      fieldErrors: {
        email: 'must not be blank',
        password: 'size must be at least 8',
      },
    }
    const data = makeEnvelope('Validation failed', problemDetail)
    const result = mapAxiosError(makeHttpError(400, data))

    expect(result.fieldErrors).toBeDefined()
    expect(result.fieldErrors).toEqual({
      email: 'must not be blank',
      password: 'size must be at least 8',
    })
  })

  it('does not include fieldErrors when there are no fieldErrors in a 400 body', () => {
    const problemDetail: ProblemDetail = {
      title: 'Validation Error',
      status: 400,
      detail: 'Something went wrong',
      instance: '/api/v1/test',
    }
    const data = makeEnvelope('Error', problemDetail)
    const result = mapAxiosError(makeHttpError(400, data))
    // fieldErrors key should be absent, not just undefined-valued.
    expect(result.fieldErrors).toBeUndefined()
  })

  it('does not include fieldErrors for non-400 responses', () => {
    // 422 responses should never carry fieldErrors per the API contract.
    const data = makeEnvelope('Business rule violated')
    const result = mapAxiosError(makeHttpError(422, data))
    expect(result.fieldErrors).toBeUndefined()
  })

  it('does not include fieldErrors for a 401 response', () => {
    const result = mapAxiosError(makeHttpError(401, null))
    expect(result.fieldErrors).toBeUndefined()
  })
})
