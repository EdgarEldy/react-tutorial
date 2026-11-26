/**
 * RegisterPage -- handles POST /api/v1/auth/register.
 *
 * WHY this page exists:
 * New users need to create an account before they can access the application.
 * Registration creates a DISABLED account; the user must then activate it
 * with the 6-digit OTP sent to their email.
 *
 * Key behaviours:
 * - On success: show "check your email" message (no auto-login; account is disabled).
 * - On 422 (BUSINESS_RULE): username or email already taken -- show backend message.
 * - On 400 (VALIDATION): map fieldErrors onto the corresponding form fields.
 * - Password confirmation is validated client-side with a Zod refine().
 */

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'

import { register } from '../api/auth.service'
import type { AppError } from '@/types/api'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'

// ---------------------------------------------------------------------------
// Zod schema with cross-field password-match refinement.
// z.refine() runs AFTER all field validations pass, making it the right place
// for validations that compare multiple fields.
// ---------------------------------------------------------------------------
const registerSchema = z
  .object({
    first_name: z.string().min(1, 'First name is required'),
    last_name: z.string().min(1, 'Last name is required'),
    // 3-50 chars per the API validation rules
    username: z.string().min(3, 'Username must be at least 3 characters').max(50, 'Username too long'),
    email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
    password: z.string().min(1, 'Password is required'),
    confirm_password: z.string().min(1, 'Please confirm your password'),
  })
  // Cross-field refinement: confirm_password must match password.
  // The path ['confirm_password'] directs the error to that specific field.
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  })

type RegisterFormValues = z.infer<typeof registerSchema>

/**
 * Full-page registration form.
 *
 * Maps server fieldErrors onto form fields via form.setError() so the user
 * sees validation messages next to the offending field, not just a toast.
 *
 * @returns Registration form page (no Shell layout)
 */
export function RegisterPage(): JSX.Element {
  const navigate = useNavigate()
  // success state replaces the form with a "check your email" message
  const [registered, setRegistered] = useState(false)
  // Top-level server error (e.g. 422 message that isn't field-specific)
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      first_name: '',
      last_name: '',
      username: '',
      email: '',
      password: '',
      confirm_password: '',
    },
  })

  const mutation = useMutation({
    mutationFn: register,
    onSuccess: () => {
      setRegistered(true)
    },
    onError: (error: AppError) => {
      setServerError(null)
      if (error.kind === 'VALIDATION' && error.fieldErrors) {
        // Map each server fieldError onto the matching form field.
        // form.setError(name, { message }) triggers FormMessage under that field.
        Object.entries(error.fieldErrors).forEach(([field, message]) => {
          form.setError(field as keyof RegisterFormValues, { message })
        })
        return
      }
      if (error.kind === 'BUSINESS_RULE') {
        // 422 -- username/email already taken; show inline below the form
        setServerError(error.message)
        return
      }
      // SERVER and NETWORK are handled by the global mutation onError in app/index.tsx
    },
  })

  function onSubmit(values: RegisterFormValues): void {
    setServerError(null)
    mutation.mutate(values)
  }

  // After successful registration, replace the form with a success message.
  if (registered) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-sm space-y-4 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
          <p className="text-sm text-muted-foreground">
            We sent a 6-digit activation code to your email address. Enter it on the{' '}
            <Link
              to="/activate-account"
              className="text-primary underline-offset-4 hover:underline"
            >
              activation page
            </Link>{' '}
            to enable your account.
          </p>
          <Button variant="outline" className="w-full" onClick={() => navigate('/activate-account')}>
            Go to activation
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Create an account</h1>
          <p className="text-sm text-muted-foreground">
            Fill in the details below to register
          </p>
        </div>

        <Form {...form}>
          {/* noValidate hands validation to Zod so we control error messages */}
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {/* First name and last name in a two-column grid */}
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="first_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>First name</FormLabel>
                    <FormControl>
                      <Input placeholder="Jane" className="w-full" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="last_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Last name</FormLabel>
                    <FormControl>
                      <Input placeholder="Doe" className="w-full" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Username</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="janedoe"
                      autoComplete="username"
                      className="w-full"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="jane@example.com"
                      autoComplete="email"
                      className="w-full"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      placeholder="••••••••"
                      autoComplete="new-password"
                      className="w-full"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="confirm_password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Confirm password</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      placeholder="••••••••"
                      autoComplete="new-password"
                      className="w-full"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Server-level error (422) shown below all fields */}
            {serverError && (
              <p className="text-sm font-medium text-destructive" role="alert">
                {serverError}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? 'Creating account...' : 'Create account'}
            </Button>
          </form>
        </Form>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link to="/login" className="text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
