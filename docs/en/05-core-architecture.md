# Branch `feature/core-architecture`

[⬅ Table of contents](01-overview.md) · [Next branch: auth ➡](06-auth.md)

**Goal**: lay the foundation every feature relies on. No business page is finished here; they start as
stubs so that the router compiles.

**Depends on**: the initial scaffold (Vite, React, TypeScript, API contract).

## What the branch delivers

| Theme | Content |
|---|---|
| Configuration | Strict TypeScript, Tailwind 4, shadcn/ui, `@/` alias, `/api/v1` proxy |
| HTTP | `api` and `publicApi` instances, interceptors, `errorMapper` |
| Data | TanStack Query client and global mutation error handling |
| Session | JWT decoding, Zustand store, `useAuth` |
| Access | `ProtectedRoute`, `RoleRoute`, `HasRole`, `HasPermission` and their hooks |
| Layout | `Shell`, 404 page, light and dark themes |
| Shared components | `PageHeader`, `EmptyState`, `ErrorBanner`, `LoadingSpinner`, `ConfirmDialog`, `Button`, `Dialog` |
| Tooling | Vitest, Testing Library, MSW, CI, Docker |

## Key files

| File | Role |
|---|---|
| `src/main.tsx` | Mounts React into `#root` in strict mode |
| `src/app/index.tsx` | Providers (Query, toasts), session restore |
| `src/app/router.tsx` | Route table |
| `src/lib/axios.ts` | Adds the token, redirects on 401 |
| `src/lib/errorMapper.ts` | HTTP status to `AppError` |
| `src/lib/jwt.ts` | `decodeJwt`, `isTokenValid` (60 second margin) |
| `src/lib/utils.ts` | `cn()` and `formatMoney()` (euros, `en-US` format) |
| `src/hooks/usePagination.ts` | Page, size and sort; changing size or sort returns to page 0 |

## Ideas introduced

### The `Shell`

The common frame: sidebar (the **Admin** menu only shows for `ADMIN`), top bar with the page title, theme
toggle (stored in `localStorage` under `theme`) and user menu. The notification bell is decorative.

### Session restore

When the store is created it reads the token from `localStorage` (key `token`). An invalid or expired token is
removed; otherwise the session is ready for the first render. No React effect is involved.

### Global mutation handling

`FORBIDDEN`, `SERVER` and `NETWORK` errors raise a toast. `CONFLICT` and `BUSINESS_RULE` are handled where
the action happened.

## Code excerpt: one error shape

```ts
export function mapStatusToKind(status: number): ErrorKind {
  if (status === 0) return 'NETWORK'
  if (status === 400) return 'VALIDATION'
  if (status === 401) return 'UNAUTHENTICATED'
  // ... 403, 404, 409, 422
  return 'SERVER'
}
```

Screens never read an HTTP code: they test `error.kind`. If the backend changes its error format, a single
file changes.

## Code excerpt: a guard route

```tsx
export function RoleRoute({ role }: RoleRouteProps): JSX.Element {
  const hasRole = useHasRole(role)
  if (!hasRole) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}
```

The route has no path: it wraps its children. `replace` stops the Back button from returning to the
forbidden page.

## Try it

1. Run the app and toggle the theme: the choice survives a reload.
2. Open `/anything-else`: the 404 page appears.
3. While signed out, open `/customers`: you land on `/login?returnUrl=%2Fcustomers`.

## Tests

| Test file | Cases |
|---|---|
| `HasPermission.test.tsx` | 8 |
| `HasRole.test.tsx` | 10 |
| `ProtectedRoute.test.tsx` | 6 |
| `RoleRoute.test.tsx` | 6 |
| `useHasPermission.test.ts` | 5 |
| `useHasRole.test.ts` | 5 |
| `axios.test.ts` | 7 |
| `errorMapper.test.ts` | 21 |
| `jwt.test.ts` | 18 |
| `auth.store.restore.test.ts` | 2 |
| `queryClient.test.ts` | 2 |
| `useClampPage.test.ts` | 2 |
| `RouteError.test.tsx` | 1 |

## Takeaway

A good foundation centralises three things nobody wants to repeat: **authentication**, **error
translation** and **layout**.
