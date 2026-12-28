# Architecture

[⬅ Table of contents](01-overview.md)

The project follows [Bulletproof React](https://github.com/alan2207/bulletproof-react): code is organised
**by feature**, and shared code is kept apart.

## Layout

```text
src/
├── app/            Root (providers) and router
├── components/
│   ├── auth/       ProtectedRoute, RoleRoute, HasRole, HasPermission
│   ├── layout/     Shell (sidebar and top bar), NotFound
│   └── ui/         shadcn/ui primitives and shared components
├── features/<name>/
│   ├── api/        Axios service + TanStack Query hooks
│   ├── pages/      One page per route
│   ├── dialogs/    Create and edit forms
│   └── types/      API JSON models
├── hooks/          useAuth, useHasRole, useHasPermission, usePagination
├── lib/            axios, errorMapper, jwt, queryClient, toast, utils
├── stores/         auth.store (Zustand)
├── types/          Shared types (ApiResponse, PageResponse, AppError…)
└── test/           Test setup
```

## Request flow

```mermaid
flowchart LR
  Page --> Hook[TanStack Query hook] --> Service --> Axios --> API[Backend]
  API -- error --> Interceptor --> AppError --> Page
```

| Layer | Responsibility | Never does |
|---|---|---|
| Page / dialog | Display and interaction | Call Axios |
| Hook (`use<Name>.ts`) | Cache, loading, invalidation | Build a URL |
| Service (`<name>.service.ts`) | Typed HTTP call, unwrap the response | Show a toast, navigate |
| `lib/axios.ts` | Token, error translation | Hold business logic |

> One exception: the authentication and profile pages call `useMutation` with a service function
> directly, without an intermediate hook.

## Response envelope

The backend always answers `{ success, message, data, timestamp }`. Services return `res.data.data`, so
components never see the envelope.

Paginated lists are `PageResponse<T>`: `{ content, page, size, totalElements, totalPages }`, with `page`
starting at **0**. JSON names stay in `snake_case`, with no mapping layer.

## Two Axios instances

| Instance | Token | On a 401 | Used for |
|---|---|---|---|
| `api` | `Authorization: Bearer` | Clears the session and redirects to `/login?returnUrl=…` | Everything that needs a session |
| `publicApi` | none | Nothing special | Login, registration, password, catalogue reads |

## State

| Kind of state | Tool | Example |
|---|---|---|
| Server data | TanStack Query | Product list |
| Session | Zustand (`auth.store.ts`) | Token, roles, current user |
| Screen state | `useState` | Open dialog, typed filter |
| Pagination | `usePagination` | Page, size, sort |

### Cache keys

Each feature declares its keys in one place (`categoriesKeys`, `productsKeys`…):

```ts
['products']                         // everything about products
['products', 'list', { page, size }] // one page of the list
['products', 'detail', 12]           // one product
```

After a mutation, `invalidateQueries` on the root key refreshes the affected lists and details.

## Routing

The router lives in [`src/app/router.tsx`](../../src/app/router.tsx). Pages are loaded on demand with
`React.lazy`, which shrinks the first download.

```text
/login, /register, /activate-account, /forgot-password, /reset-password   (outside the Shell)
Shell
├── /categories, /categories/:id, /products, /products/:id               (public)
└── ProtectedRoute
    ├── /, /profile, /customers, /customers/:id, /orders, /orders/:id     (signed in)
    └── RoleRoute ADMIN
        └── /users, /roles, /permissions
*  → 404 page
```

## Access control

Roles and permissions come from the **JWT claims**, decoded by `src/lib/jwt.ts`. The signature is not
verified in the browser: the backend stays the authority. Hiding a button improves the interface but
protects nothing by itself.

| Primitive | Use |
|---|---|
| `<ProtectedRoute>` | Requires a session |
| `<RoleRoute role="ADMIN">` | Requires a role, otherwise back to `/` |
| `<HasRole role="ADMIN">` | Renders an element for a role |
| `<HasPermission permission="PRODUCT:WRITE">` | Renders an element for a permission (available, not used yet) |

## Error handling

`errorMapper.ts` turns any HTTP failure into `AppError { kind, status, message, fieldErrors? }`.

| HTTP | `kind` | Usual reaction |
|---|---|---|
| 400 | `VALIDATION` | `fieldErrors` placed on fields |
| 401 | `UNAUTHENTICATED` | Sign out, or a message on the login form |
| 403 | `FORBIDDEN` | Toast |
| 404 | `NOT_FOUND` | Not-found state |
| 409 | `CONFLICT` | Dialog stays open with a **Reload** button |
| 422 | `BUSINESS_RULE` | Backend message shown next to the action |
| other (5xx) | `SERVER` | Message and retry |
| no response | `NETWORK` | "Unable to connect" and retry |

List and detail pages handle **loading**, **error with retry** and **empty** states.
