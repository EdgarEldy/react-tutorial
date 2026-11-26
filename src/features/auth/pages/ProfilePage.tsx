/**
 * ProfilePage -- authenticated user's own profile view.
 *
 * WHY this page exists:
 * Any authenticated user needs to see their account details and the roles and
 * permissions they hold. They can also update their username and/or email.
 *
 * Key behaviours:
 * - Loads account info from currentUser (Zustand) -- already set by login/restore.
 * - Roles and permissions come from the JWT claims (Zustand), NOT from /auth/me.
 *   This matches the README requirement: "Roles and permissions used by the UI
 *   come from the JWT claims".
 * - The edit dialog calls PUT /users/{id} with only the changed fields.
 * - On 422 (username/email taken): show backend message inline in the dialog.
 */

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation } from '@tanstack/react-query'

import { updateProfile } from '../api/auth.service'
import { useAuth } from '@/hooks/useAuth'
import { toast } from '@/lib/toast'
import type { AppError } from '@/types/api'

import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'

// ---------------------------------------------------------------------------
// Edit profile schema -- both fields optional because only changed values are sent
// ---------------------------------------------------------------------------
const editProfileSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(50, 'Username too long')
    .optional()
    .or(z.literal('')),
  email: z.string().email('Enter a valid email address').optional().or(z.literal('')),
})

type EditProfileFormValues = z.infer<typeof editProfileSchema>

/**
 * Authenticated user profile page.
 *
 * Reads auth state from Zustand directly (not via useQuery) because the data
 * is already in the store from login/session-restore. The edit dialog uses
 * useMutation for the PUT /users/{id} call.
 *
 * @returns Profile page (inside Shell layout via ProtectedRoute)
 */
export function ProfilePage(): JSX.Element {
  const { currentUser, roles, permissions, setCurrentUser } = useAuth()
  const [editOpen, setEditOpen] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<EditProfileFormValues>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      username: currentUser?.username ?? '',
      email: currentUser?.email ?? '',
    },
  })

  const mutation = useMutation({
    mutationFn: (body: EditProfileFormValues) => {
      if (!currentUser) throw new Error('No current user')
      // Only send fields that have a non-empty value
      const patch = {
        ...(body.username ? { username: body.username } : {}),
        ...(body.email ? { email: body.email } : {}),
      }
      return updateProfile(currentUser.id, patch)
    },
    onSuccess: (updated) => {
      // Update the Zustand store with the returned profile
      setCurrentUser(updated)
      toast.success('Profile updated successfully')
      setEditOpen(false)
    },
    onError: (error: AppError) => {
      setServerError(null)
      if (error.kind === 'BUSINESS_RULE') {
        // 422: username or email already in use; keep dialog open
        setServerError(error.message)
        return
      }
      if (error.kind === 'VALIDATION' && error.fieldErrors) {
        Object.entries(error.fieldErrors).forEach(([field, message]) => {
          form.setError(field as keyof EditProfileFormValues, { message })
        })
        return
      }
      // SERVER and NETWORK handled globally
    },
  })

  function onSubmit(values: EditProfileFormValues): void {
    setServerError(null)
    mutation.mutate(values)
  }

  function openEdit(): void {
    // Reset form to current values before opening
    form.reset({
      username: currentUser?.username ?? '',
      email: currentUser?.email ?? '',
    })
    setServerError(null)
    setEditOpen(true)
  }

  if (!currentUser) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">Loading profile...</p>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <PageHeader
        title="My Profile"
        description="Your account details and assigned permissions"
        actions={
          <Button variant="outline" onClick={openEdit}>
            Edit profile
          </Button>
        }
      />

      {/* Account information card */}
      <div className="rounded-lg border bg-card p-6 space-y-4">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Account
        </h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
          <div>
            <dt className="text-muted-foreground">First name</dt>
            <dd className="font-medium">{currentUser.first_name}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Last name</dt>
            <dd className="font-medium">{currentUser.last_name}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Username</dt>
            <dd className="font-medium">{currentUser.username}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Email</dt>
            <dd className="font-medium">{currentUser.email}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Status</dt>
            <dd>
              {currentUser.enabled ? (
                <Badge variant="success">Active</Badge>
              ) : (
                <Badge variant="destructive">Disabled</Badge>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Account lock</dt>
            <dd>
              {currentUser.account_locked ? (
                <Badge variant="destructive">Locked</Badge>
              ) : (
                <Badge variant="success">Unlocked</Badge>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <Separator />

      {/* Roles -- read from JWT claims, not from /auth/me */}
      <div className="rounded-lg border bg-card p-6 space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Roles
        </h2>
        {/* roles from JWT claims (useAuth -> Zustand) */}
        {roles.length === 0 ? (
          <p className="text-sm text-muted-foreground">No roles assigned</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {roles.map((role) => (
              <Badge key={role} variant="secondary">
                {role}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Permissions -- read from JWT claims */}
      <div className="rounded-lg border bg-card p-6 space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Permissions
        </h2>
        {permissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No permissions assigned</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {permissions.map((perm) => (
              <Badge key={perm} variant="outline">
                {perm}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Edit profile dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Edit profile</DialogTitle>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Username</FormLabel>
                    <FormControl>
                      <Input className="w-full" {...field} />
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
                      <Input type="email" className="w-full" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* 422 inline error */}
              {serverError && (
                <p className="text-sm font-medium text-destructive" role="alert">
                  {serverError}
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditOpen(false)}
                  disabled={mutation.isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={mutation.isPending}>
                  {mutation.isPending ? 'Saving...' : 'Save changes'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
