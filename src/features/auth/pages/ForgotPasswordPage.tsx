/**
 * ForgotPasswordPage: handles POST /api/v1/auth/forgot-password.
 *
 * WHY this page exists:
 * Users who cannot remember their password need a self-service reset path.
 *
 * Key behaviours:
 * - The backend ALWAYS returns 200, even for unknown emails, to prevent
 *   user enumeration. The UI always shows the same neutral confirmation.
 * - After submission (whether success or backend error) replace the form with
 *   the same neutral message so there is no information leak.
 * - The confirmation is shown even when the email does not exist in the system.
 */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import type { AppError } from '@/types/api'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'

import { forgotPassword } from '../api/auth.service'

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

const forgotSchema = z.object({
  email: z.string().min(1, 'Email is required').check(z.email('Enter a valid email address')),
})

type ForgotFormValues = z.infer<typeof forgotSchema>

/**
 * Full-page forgot-password form; always shows the same neutral message after
 * submission to prevent user enumeration (whether the email exists or not).
 *
 * @returns Forgot password form page (no Shell layout)
 */
export function ForgotPasswordPage(): JSX.Element {
  // `submitted` replaces the form with the neutral confirmation message
  const [submitted, setSubmitted] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  })

  const mutation = useMutation({
    mutationFn: forgotPassword,
    onSuccess: () => {
      // Always show the confirmation, regardless of whether the email exists
      setSubmitted(true)
    },
    onError: (error: AppError) => {
      // a failed delivery must not be reported as sent
      if (error.kind === 'SERVER' || error.kind === 'NETWORK') {
        setServerError(error.message)
        return
      }
      // other answers stay neutral so nobody can tell whether the address is registered
      setSubmitted(true)
    },
  })

  function onSubmit(values: ForgotFormValues): void {
    setServerError(null)
    mutation.mutate(values)
  }

  // Neutral confirmation screen (shown after any submission)
  if (submitted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-sm space-y-4 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
          <p className="text-sm text-muted-foreground">
            If an account with that email address exists, we sent a password reset link.
            Check your inbox and follow the link to reset your password.
          </p>
          <Link
            to="/login"
            className="inline-block text-sm text-primary underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Forgot your password?</h1>
          <p className="text-sm text-muted-foreground">
            Enter your email and we&apos;ll send you a reset link
          </p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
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

            {serverError && (
              <p className="text-sm font-medium text-destructive" role="alert">
                {serverError}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? 'Sending...' : 'Send reset link'}
            </Button>
          </form>
        </Form>

        <p className="text-center text-sm text-muted-foreground">
          <Link to="/login" className="text-primary underline-offset-4 hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
