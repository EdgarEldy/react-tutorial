# Branch `feature/auth`

[⬅ core-architecture](05-core-architecture.md) · [Table of contents](01-overview.md) · [rbac ➡](07-rbac.md)

**Goal**: let a person create an account, sign in and manage their profile.

**Depends on**: `feature/core-architecture`.

## Screens

| Route | Call | Behaviour |
|---|---|---|
| `/login` | `POST /auth/login`, then `GET /auth/me` | On 401 the backend message shows in the form. Otherwise go to `returnUrl` or `/` |
| `/register` | `POST /auth/register` | Both passwords must match; then a "Check your email" screen |
| `/activate-account` | `POST /auth/activate-account` | Email and the 6-digit code received by email |
| `/forgot-password` | `POST /auth/forgot-password` | Always the same confirmation, so accounts cannot be probed |
| `/reset-password?token=…` | `POST /auth/reset-password` | Without a token in the URL the page reports an invalid link |
| `/profile` | `PUT /users/{id}` | Details, roles, permissions and an edit dialog |

## Registration path

```mermaid
sequenceDiagram
  participant U as User
  participant A as App
  participant B as Backend
  U->>A: Registration form
  A->>B: POST /auth/register
  B-->>U: Email with a 6-digit code
  U->>A: Email + code
  A->>B: POST /auth/activate-account
  A-->>U: Redirect to /login
```

## Login path

1. `publicApi` sends the email and password.
2. `setToken` stores the token and extracts roles and permissions.
3. `getCurrentUser` loads the profile; a failure here does not cancel the login.
4. Redirect to the page first requested.

Sign out (in the `Shell`) calls `POST /auth/logout` to invalidate the token server side, then clears the
session **even if the call fails**.

## Files

```text
features/auth/
├── api/auth.service.ts     login, register, activateAccount, forgotPassword,
│                           resetPassword, logout, refreshToken, getCurrentUser, updateProfile
├── pages/                  Login, Register, ActivateAccount, ForgotPassword, ResetPassword, Profile
├── types/index.ts
└── auth.routes.tsx         Public and protected routes
```

Shared additions: `form.tsx`, `input.tsx`, `select.tsx`, `password-input.tsx` (show / hide), `label`, `badge`,
`separator`.

## Dependencies introduced

`react-hook-form`, `zod`, `@hookform/resolvers`: see [Dependencies](04-dependencies.md).

## Validation

| Field | Rule |
|---|---|
| `email` | Required, email format |
| `username` | 3 to 50 characters |
| `password` | Required (the policy is enforced by the backend) |
| `confirm_password` | Same as the password |
| `activation_code` | Exactly 6 digits |

## Code excerpt: login

```ts
onSuccess: async (data) => {
  setAuthError(null)
  setToken(data.access_token)          // roles and permissions read from the token
  try {
    const user = await getCurrentUser() // profile shown in the top bar
    setCurrentUser(user)
  } catch {
    // login stays valid even if the profile cannot be loaded
  }
  const returnUrl = searchParams.get('returnUrl') ?? '/'
  navigate(returnUrl, { replace: true })
}
```

## Code excerpt: comparing two fields with Zod

```ts
.refine((data) => data.password === data.confirm_password, {
  message: 'Passwords do not match',
  path: ['confirm_password'],   // the message shows under the second field
})
```

## What you learn

- A JWT can be read in the browser, but not verified there.
- A Zustand store is usable outside components (`useAuthStore.getState()`), for instance in an interceptor.
- React Hook Form's `setError` puts backend errors back on the right fields.
- A deliberately neutral answer protects against account enumeration.

## Try it

1. Register with two different passwords: the form blocks without calling the API.
2. Sign in with a wrong password: the message appears in the form.
3. Request a reset for an unknown address: the confirmation is identical.

## Tests

| Test file | Cases |
|---|---|
| `auth.service.test.ts` | 10 |
| `ActivateAccountPage.test.tsx` | 11 |
| `ForgotPasswordPage.test.tsx` | 10 |
| `LoginPage.test.tsx` | 12 |
| `ProfilePage.test.tsx` | 17 |
| `RegisterPage.test.tsx` | 14 |
| `ResetPasswordPage.test.tsx` | 13 |
| `auth.store.test.ts` | 20 |

## See also

[Known limitations](14-known-limitations.md): profile after a reload, and network errors on these forms.
