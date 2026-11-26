/**
 * ResetPasswordPage -- handles POST /api/v1/auth/reset-password?token=...
 *
 * WHY this page exists:
 * The user arrives here from the password-reset email link, which includes a
 * one-time token as a query parameter. This page collects the new password
 * and sends the token + body to the backend.
 *
 * Key behaviours:
 * - The token is extracted from ?token= via useSearchParams (not from a form field).
 * - On success: navigate to /login.
 * - On 400: the token is invalid or expired; show the backend message inline.
 * - Password confirmation validated client-side with Zod refine().
 * - If no token is in the URL, show an error state immediately.
 */

import { useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'

import { resetPassword } from '../api/auth.service'
import { toast } from '@/lib/toast'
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

const resetSchema = z
  .object({
    new_password: z.string().min(1, 'New password is required'),
    confirm_password: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  })

type ResetFormValues = z.infer<typeof resetSchema>

/**
 * Full-page password-reset form.
 *
 * Reads the reset token from the URL query string and passes it as a
 * query parameter to the backend service (not in the request body).
 *
 * @returns Reset password form page (no Shell layout)
 */
export function ResetPasswordPage(): JSX.Element {
  const navigate = useNavigate()
  // useSearchParams gives us the parsed URL query string
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { new_password: '', confirm_password: '' },
  })

  const mutation = useMutation({
    // The token is captured in the closure from searchParams; it is not a
    // form field. The service passes it as ?token= to the backend.
    mutationFn: (body: ResetFormValues) => resetPassword(token ?? '', body),
    onSuccess: () => {
      toast.success('Password reset successfully. You can now sign in.')
      navigate('/login', { replace: true })
    },
    onError: (error: AppError) => {
      setServerError(null)
      if (error.kind === 'VALIDATION') {
        // 400: token invalid or expired -- show inline
        setServerError(error.message)
        return
      }
      // SERVER and NETWORK handled globally
    },
  })

  function onSubmit(values: ResetFormValues): void {
    setServerError(null)
    mutation.mutate(values)
  }

  // Guard: if there is no token in the URL, the link is broken or already used.
  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-sm space-y-4 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Invalid reset link</h1>
          <p className="text-sm text-muted-foreground">
            This password reset link is missing or invalid. Please request a new one.
          </p>
          <Link
            to="/forgot-password"
            className="inline-block text-sm text-primary underline-offset-4 hover:underline"
          >
            Request a new reset link
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
          <p className="text-sm text-muted-foreground">Enter and confirm your new password</p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <FormField
              control={form.control}
              name="new_password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>New password</FormLabel>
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
                  <FormLabel>Confirm new password</FormLabel>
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

            {/* Backend error (invalid/expired token) shown below the fields */}
            {serverError && (
              <p className="text-sm font-medium text-destructive" role="alert">
                {serverError}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? 'Resetting...' : 'Reset password'}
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
