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

On startup, `App` reads the token from `localStorage` (key `token`). If there is none, nothing happens; if
it is invalid or expired, it is removed; otherwise the store is rebuilt with `setToken`. This happens too late for protected pages: see [known limitations](14-known-limitations.md).

### Global mutation handling

`FORBIDDEN`, `SERVER` and `NETWORK` errors raise a toast. `CONFLICT` and `BUSINESS_RULE` are handled where
the action happened.

## Tests

`errorMapper`, `jwt`, Axios interceptors, then the guards and access hooks.

## Takeaway

A good foundation centralises three things nobody wants to repeat: **authentication**, **error
translation** and **layout**.
