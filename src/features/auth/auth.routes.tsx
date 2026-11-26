/**
 * Auth feature route definitions.
 *
 * WHY a separate routes file per feature?
 * Keeping route definitions inside the feature folder makes each feature
 * self-contained: adding or modifying auth routes does not require editing
 * the central router.tsx. The router imports these definitions and mounts them.
 *
 * All auth pages are outside the Shell layout (no sidebar / toolbar).
 * They render as full-page centered forms.
 *
 * The lazy() pattern defers bundle loading: the login page code is not
 * downloaded until the user navigates to /login for the first time.
 */

// The react-refresh/only-export-components rule is disabled here because this
// is a configuration module, not a component module. See router.tsx for the same rationale.
/* eslint-disable react-refresh/only-export-components */

import { lazy, type ReactElement } from 'react'
import type { RouteObject } from 'react-router-dom'

const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })),
)
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
)
const ActivateAccountPage = lazy(() =>
  import('./pages/ActivateAccountPage').then((m) => ({ default: m.ActivateAccountPage })),
)
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
)
const ResetPasswordPage = lazy(() =>
  import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
)
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
)

/**
 * Public auth routes (no shell layout, no auth required).
 *
 * These are the top-level routes for login, register, activation, and
 * password management. They render full-page forms with their own layout.
 *
 * @returns Array of RouteObject for the auth flow pages
 */
export function getPublicAuthRoutes(): RouteObject[] {
  return [
    { path: '/login', element: <LoginPage /> as ReactElement },
    { path: '/register', element: <RegisterPage /> as ReactElement },
    { path: '/activate-account', element: <ActivateAccountPage /> as ReactElement },
    { path: '/forgot-password', element: <ForgotPasswordPage /> as ReactElement },
    { path: '/reset-password', element: <ResetPasswordPage /> as ReactElement },
  ]
}

/**
 * Protected auth routes (inside the Shell layout, require authentication).
 *
 * ProfilePage is nested under ProtectedRoute in router.tsx so only
 * authenticated users can reach /profile.
 *
 * @returns Array of RouteObject for the authenticated profile page
 */
export function getProtectedAuthRoutes(): RouteObject[] {
  return [{ path: '/profile', element: <ProfilePage /> as ReactElement }]
}
