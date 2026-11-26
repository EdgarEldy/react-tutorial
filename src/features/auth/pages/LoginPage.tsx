/**
 * LoginPage: handles POST /api/v1/auth/login.
 *
 * WHY this page exists:
 * The login screen is the entry point for all authenticated features. It must
 * handle a 401 inline (show the backend message on the form) and NOT redirect,
 * because a 401 from the login endpoint means wrong credentials, not an
 * expired session.
 *
 * Key behaviours:
 * - On success: store the token, load the user profile, then navigate to the
 *   returnUrl (from ?returnUrl=... query param) or to "/".
 * - On 401: show the server message below the form. No session clear, no redirect.
 * - On other errors (5xx, NETWORK): the global mutation handler shows a toast.
 * - Form is disabled while the mutation is in flight (isPending).
 * - Links to /register and /forgot-password.
 */

import { useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'

import { login, getCurrentUser } from '../api/auth.service'
import { useAuthStore } from '@/stores/auth.store'
import type { AppError } from '@/types/api'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'

// ---------------------------------------------------------------------------
// Zod schema: drives both client-side validation and TypeScript types.
// z.infer<typeof schema> gives the form's value type with zero extra code.
// ---------------------------------------------------------------------------
const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

type LoginFormValues = z.infer<typeof loginSchema>

/**
 * Full-page login form.
 *
 * Uses useMutation from TanStack Query for the login HTTP call. This gives us
 * isPending (disable the submit button), isError, and onSuccess/onError
 * lifecycle hooks without manual state management.
 *
 * @returns Login form page (no Shell layout, full-page centered)
 */
export function LoginPage(): JSX.Element {
  const navigate = useNavigate()
  // useSearchParams reads query parameters like ?returnUrl=/customers
  const [searchParams] = useSearchParams()
  const { setToken, setCurrentUser } = useAuthStore()

  // Local state for the inline 401 error message.
  // WHY local state instead of form.setError?
  // The backend 401 on login is not tied to a specific field; it's a
  // credential-level error that should appear below the whole form.
  const [authError, setAuthError] = useState<string | null>(null)

  // useForm<T> with zodResolver connects the Zod schema to the form.
  // The resolver runs validation on every submit before onSubmit is called.
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: async (data) => {
      // Clear any previous inline error
      setAuthError(null)
      // Store the JWT; this updates Zustand state (roles, permissions, isAuthenticated)
      setToken(data.access_token)
      try {
        // Load the user profile immediately after login so the Shell can show
        // the username. The call is in a try/catch so a /auth/me failure does
        // not block navigation; the user is still authenticated by the JWT.
        const user = await getCurrentUser()
        setCurrentUser(user)
      } catch {
        // Profile load failure is non-fatal; navigation proceeds.
      }
      // Navigate to the return URL if present, otherwise go to the root.
      const returnUrl = searchParams.get('returnUrl') ?? '/'
      navigate(returnUrl, { replace: true })
    },
    onError: (error: AppError) => {
      // WHY handle UNAUTHENTICATED here instead of in the global handler?
      // A 401 from POST /auth/login means wrong credentials or locked account.
      // It must NOT trigger the session-clear redirect that the Axios interceptor
      // applies to 401s from authenticated endpoints. publicApi does not redirect,
      // so the error reaches here and we handle it with an inline message.
      if (error.kind === 'UNAUTHENTICATED') {
        setAuthError(error.message)
        return
      }
      // FORBIDDEN and VALIDATION are unlikely on login; the global handler
      // in app/index.tsx covers SERVER and NETWORK.
    },
  })

  function onSubmit(values: LoginFormValues): void {
    // Clear previous inline error before each attempt
    setAuthError(null)
    mutation.mutate(values)
  }

  return (
    // Full-page centered layout (no Shell sidebar/toolbar)
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        {/* Page title */}
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
          <p className="text-sm text-muted-foreground">Sign in to your account</p>
        </div>

        <Form {...form}>
          {/* noValidate disables HTML5 built-in validation so Zod/React Hook Form runs instead */}
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {/* Email field */}
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Password field */}
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <PasswordInput
                      placeholder="••••••••"
                      autoComplete="current-password"
                      className="w-full"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Inline 401 error shown below all fields, not tied to a specific one */}
            {authError && (
              <p className="text-sm font-medium text-destructive" role="alert">
                {authError}
              </p>
            )}

            {/* Submit button: disabled while request is in flight */}
            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>
        </Form>

        {/* Navigation links */}
        <div className="space-y-2 text-center text-sm">
          <Link
            to="/forgot-password"
            className="text-primary underline-offset-4 hover:underline"
          >
            Forgot your password?
          </Link>
          <p className="text-muted-foreground">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="text-primary underline-offset-4 hover:underline">
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
