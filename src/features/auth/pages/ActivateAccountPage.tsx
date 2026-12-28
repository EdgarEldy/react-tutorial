/**
 * ActivateAccountPage: handles POST /api/v1/auth/activate-account.
 *
 * WHY this page exists:
 * Registration creates a disabled account. The backend sends a 6-digit OTP
 * to the user's email. This page captures the email + code and activates
 * the account.
 *
 * Key behaviours:
 * - On success: navigate to /login with a success toast.
 * - On 400: show the backend message inline (invalid or expired code).
 * - The activation_code field accepts exactly 6 digits (validated by Zod).
 */

import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'

import { activateAccount } from '../api/auth.service'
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

// ---------------------------------------------------------------------------
// Zod schema
// ---------------------------------------------------------------------------
const activateSchema = z.object({
  email: z.string().min(1, 'Email is required').check(z.email('Enter a valid email address')),
  // activation_code is exactly 6 numeric digits
  activation_code: z
    .string()
    .length(6, 'Activation code must be exactly 6 digits')
    .regex(/^\d+$/, 'Activation code must contain only digits'),
})

type ActivateFormValues = z.infer<typeof activateSchema>

/**
 * Full-page activation form with email and 6-digit OTP fields.
 *
 * @returns Activation form page (no Shell layout)
 */
export function ActivateAccountPage(): JSX.Element {
  const navigate = useNavigate()
  // Server-level error shown below the form (e.g. invalid or expired code)
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<ActivateFormValues>({
    resolver: zodResolver(activateSchema),
    defaultValues: { email: '', activation_code: '' },
  })

  const mutation = useMutation({
    mutationFn: activateAccount,
    onSuccess: () => {
      toast.success('Account activated! You can now sign in.')
      navigate('/login', { replace: true })
    },
    onError: (error: AppError) => {
      setServerError(null)
      if (error.kind === 'VALIDATION') {
        // 400: the activation code is invalid or expired; show backend message inline.
        setServerError(error.message)
        return
      }
      // SERVER and NETWORK handled globally
    },
  })

  function onSubmit(values: ActivateFormValues): void {
    setServerError(null)
    mutation.mutate(values)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Activate your account</h1>
          <p className="text-sm text-muted-foreground">
            Enter the 6-digit code we sent to your email address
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

            <FormField
              control={form.control}
              name="activation_code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Activation code</FormLabel>
                  <FormControl>
                    {/* inputMode="numeric" on mobile shows the numeric keyboard */}
                    <Input
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="123456"
                      className="w-full tracking-widest text-center"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Backend error (invalid/expired code) shown below the fields */}
            {serverError && (
              <p className="text-sm font-medium text-destructive" role="alert">
                {serverError}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? 'Activating...' : 'Activate account'}
            </Button>
          </form>
        </Form>

        <p className="text-center text-sm text-muted-foreground">
          Didn&apos;t receive the email?{' '}
          <Link to="/register" className="text-primary underline-offset-4 hover:underline">
            Register again
          </Link>
        </p>
      </div>
    </div>
  )
}
