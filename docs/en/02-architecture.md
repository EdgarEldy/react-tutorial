# Architecture

[⬅ Table of contents](01-overview.md) · [Conventions ➡](03-conventions.md)

This document explains **how the project is organised and why**. Read it top to bottom: from the whole
system down to the path of one request, then to adding a feature.

- [1. System view](#1-system-view)
- [2. Code organisation](#2-code-organisation)
- [3. Dependency rules](#3-dependency-rules)
- [4. Application startup](#4-application-startup)
- [5. The layers of a feature](#5-the-layers-of-a-feature)
- [6. The HTTP layer](#6-the-http-layer)
- [7. State and cache](#7-state-and-cache)
- [8. Session and access](#8-session-and-access)
- [9. Routing](#9-routing)
- [10. Forms](#10-forms)
- [11. Error handling](#11-error-handling)
- [12. Interface and theme](#12-interface-and-theme)
- [13. Architecture decisions](#13-architecture-decisions)

## 1. System view

The app is a **SPA** (single page application): the browser loads one HTML page, then React changes the
content without reloading. It holds no business data: everything comes from the API.

```mermaid
flowchart LR
  subgraph Browser
    UI[React application]
    LS[(localStorage<br/>token, theme)]
    UI <--> LS
  end
  UI -- "/api/v1" --> P["Proxy<br/>Vite in development<br/>nginx in production"]
  P --> API["Spring Boot API<br/>port 8080"]
  API --> DB[(Database)]
```

The proxy lets the browser talk to a single origin: no CORS, no server address in the code. The database
belongs to the backend and is not described here.

## 2. Code organisation

The project follows [Bulletproof React](https://github.com/alan2207/bulletproof-react): code is grouped
**by feature**, not by file type. Everything about products lives in one place.

```text
src/
├── main.tsx        Entry point: mounts React into #root
├── index.css       Tailwind and theme variables
├── app/            index.tsx (providers, session) and router.tsx
├── features/       One business feature per folder
│   ├── auth/       categories/  products/  customers/  orders/
│   └── users/      roles/       permissions/  dashboard/
├── components/
│   ├── auth/       Route guards and conditional rendering
│   ├── layout/     Shell and 404 page
│   └── ui/         shadcn/ui primitives and shared components
├── hooks/          Cross-cutting hooks (access, pagination)
├── lib/            Technical tools (HTTP, errors, JWT, cache)
├── stores/         Global client state (session)
├── types/          Types shared by the whole app
└── test/           Test setup
```

Anatomy of a feature:

```text
features/categories/
├── types/index.ts                 Data shapes (mirror of the API JSON)
├── api/categories.service.ts      HTTP calls
├── api/useCategories.ts           Cache keys and reads
├── api/useCategoryMutations.ts    Create, update, delete
├── dialogs/CategoryFormDialog.tsx Form
└── pages/                         List and detail, one page per route
```

A folder exists only when needed: `dashboard/` is a single page, `auth/` has no separate dialog.

## 3. Dependency rules

Imports go **one way**: from the most specific to the most generic.

```mermaid
flowchart TD
  app["app/<br/>wires everything"] --> features["features/<br/>business"]
  app --> components["components/"]
  features --> components
  features --> hooks["hooks/"]
  components --> hooks
  features --> lib["lib/"]
  hooks --> stores["stores/"]
  lib --> stores
  lib --> types["types/"]
  stores --> types
```

Shared code (`components/`, `hooks/`, `lib/`, `stores/`, `types/`) **never** imports a feature. A feature
can therefore be removed without breaking the foundation.

Some reuse exists between features. It goes through **hooks or types**, never pages:

| Consumer | Reuses | Why |
|---|---|---|
| `products` | `useAllCategories` | Category filter and select |
| `orders` | `useCustomers`, `useProducts` | Filters and order form |
| `users` | `useAllRoles`, `auth` types | Role assignment |
| `roles` | `useAllPermissions` | Permission assignment |
| `dashboard` | hooks of `categories`, `products`, `customers`, `orders` | Indicators |

These rules are conventions: no tool enforces them.

## 4. Application startup

```mermaid
flowchart TD
  H[index.html] --> M["main.tsx<br/>createRoot + StrictMode"]
  M --> A["App<br/>app/index.tsx"]
  A --> Q[QueryClientProvider<br/>server cache]
  Q --> S["Suspense<br/>waits for lazy pages"]
  S --> R[RouterProvider]
  Q --> T[Toaster<br/>notifications]
  R --> Sh[Shell + current page]
```

`App` also restores the session from the stored token, inside a `useEffect`.

> **Warning**: a `useEffect` runs **after** the first render. On reload the store is still empty when
> `ProtectedRoute` renders, so a protected page sends you to `/login` even with a valid token. See
> [known limitations](14-known-limitations.md).

## 5. The layers of a feature

```mermaid
flowchart LR
  Page["Page / dialog"] --> Hook["TanStack Query hook"] --> Service --> Axios["Axios instance"] --> API
```

| Layer | Responsibility | Never does |
|---|---|---|
| Types | Describe the JSON | Hold logic |
| Service | Call the API, unwrap the response | Toast, navigation, cache |
| Hook | Cache, loading, invalidation | Build a URL |
| Page / dialog | Display, react to actions | Call Axios |

### Following the categories feature

**The service** knows the URL and removes the envelope:

```ts
export async function getCategory(id: number): Promise<CategoryResponse> {
  const res = await publicApi.get<ApiResponse<CategoryResponse>>(`/categories/${id}`)
  return res.data.data
}
```

**The read hook** ties a cache key to that call:

```ts
export function useCategories(params: { page: number; size: number; sort?: string }) {
  return useQuery({
    queryKey: categoriesKeys.list(params),
    queryFn: () => getCategories(params),
  })
}
```

**The mutation** writes, then marks the cache stale:

```ts
return useMutation({
  mutationFn: (body: CategoryRequest) => createCategory(body),
  onSuccess: () => {
    void queryClient.invalidateQueries({ queryKey: categoriesKeys.all })
  },
})
```

**The page** only sees states:

```tsx
const { data, isLoading, isError, error, refetch } = useCategories(params)
```

### Exceptions to the model

| Place | Difference |
|---|---|
| Authentication and profile pages | `useMutation` written in the page, with no hooks file |
| `Shell` | Sign out calls `api.post('/auth/logout')` directly, bypassing `auth.service` |

## 6. The HTTP layer

All network traffic goes through [`src/lib/axios.ts`](../../src/lib/axios.ts).

| Instance | Token | On a 401 | Used for |
|---|---|---|---|
| `api` | `Authorization: Bearer` | Clears the session, redirects to `/login?returnUrl=…` | Everything that needs a session |
| `publicApi` | none | Only passes the error on | Login, registration, password, catalogue reads |

Two instances stop a wrong password (401 on login) from triggering a redirect.

```mermaid
sequenceDiagram
  participant P as Page
  participant S as Service
  participant I as Interceptors
  participant B as Backend
  P->>S: getById(12)
  S->>I: api.get('/customers/12')
  I->>B: request + Bearer
  alt success
    B-->>S: success, message, data, timestamp
    S-->>P: data only
  else error
    B-->>I: HTTP status + detail
    I-->>P: AppError
    Note over I: on 401, sign out and redirect
  end
```

### Response formats

```ts
interface ApiResponse<T> { success: boolean; message: string; data: T; timestamp: string }

interface PageResponse<T> {
  content: T[]; page: number; size: number; totalElements: number; totalPages: number
}
```

`page` starts at **0**. JSON names stay in `snake_case`: there is no mapping layer, so the code compares
directly with the contract.

Services drop empty filters before sending a request.

## 7. State and cache

The rule: **every piece of data has one owner**.

| Kind of state | Owner | Example | Lifetime |
|---|---|---|---|
| Server data | TanStack Query | Product list | In-memory cache |
| Session | Zustand `auth.store` | Token, roles, user | Tab, token kept in `localStorage` |
| Screen | `useState` | Open dialog, typed filter | The component |
| Form | React Hook Form | Values and errors | The dialog |
| Pagination | `usePagination` | Page, size, sort | The page |
| Preference | `localStorage` | Theme | Persistent |

Server data is not copied into Zustand: it would soon be wrong.

### Cache keys

```ts
['products']                          // root: everything about products
['products', 'list', { page, size }]  // one filtered page
['products', 'detail', 12]            // one product
```

Invalidating `['products']` refreshes every key starting that way. Changing a filter changes the key, which
triggers a new request.

| Setting | Where | Intended effect |
|---|---|---|
| `staleTime: 60_000`, `retry: 1` | `lib/queryClient.ts` | Data fresh for a minute, a single retry |
| 5 minute `staleTime` | `useAllCategories`, `useAllRoles`, `useAllPermissions` | Rarely changing reference lists |
| Mutation `onError` | `app/index.tsx` | Toast for 403, 5xx and network failure |

> The first row does not apply today: `setDefaultOptions` overwrites it (see
> [known limitations](14-known-limitations.md)).

## 8. Session and access

### Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Anonymous
  Anonymous --> SignedIn: login then setToken
  SignedIn --> Anonymous: sign out
  SignedIn --> Anonymous: 401 response
  SignedIn --> Anonymous: page reload (current defect)
```

### The token

`setToken` stores the token in `localStorage`, then `decodeJwt` reads its content:

```ts
interface JwtClaims {
  sub: string          // username
  roles: string[]      // ['ADMIN']
  permissions: string[] // ['PRODUCT:READ']
  exp: number          // expiry, in seconds
  jti: string          // token identifier
}
```

Access rights come from the token. The profile (`currentUser`) comes from `GET /auth/me`, called after
login.

The browser **does not verify the signature**. Hiding a button improves the interface but protects nothing:
the backend allows or refuses.

### Three levels of protection

| Level | Tool | Example |
|---|---|---|
| Route for signed-in users | `<ProtectedRoute>` | `/customers` |
| Route for a role | `<RoleRoute role="ADMIN">` | `/users` |
| Screen element | `<HasRole>`, `<HasPermission>` | "Create product" button |

`<HasPermission>` is available but no screen uses it yet.

## 9. Routing

[`src/app/router.tsx`](../../src/app/router.tsx) uses `createBrowserRouter`. **Pathless routes** act as
wrappers: they render `<Outlet />` when their condition holds.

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

Each page is loaded with `React.lazy`: its code is downloaded on first visit only. `Suspense` shows a
spinner meanwhile.

## 10. Forms

```mermaid
flowchart LR
  Input --> Zod{"Zod schema valid?"}
  Zod -- no --> Field[Message under the field]
  Zod -- yes --> M[Mutation]
  M -- success --> F[Invalidate and close]
  M -- "400 with fieldErrors" --> Field
  M -- other error --> Root[Message in the form]
```

TypeScript types are derived from the schema (`z.infer`), so they are written once. Browser validation does
not replace the backend's.

## 11. Error handling

`errorMapper.ts` turns every failure into `AppError { kind, status, message, fieldErrors? }`. The rest of
the app only handles that type.

| HTTP | `kind` | Usual reaction |
|---|---|---|
| 400 | `VALIDATION` | `fieldErrors` placed on fields |
| 401 | `UNAUTHENTICATED` | Sign out, or a message on the login form |
| 403 | `FORBIDDEN` | Toast |
| 404 | `NOT_FOUND` | Not-found state |
| 409 | `CONFLICT` | Dialog stays open with a **Reload** button |
| 422 | `BUSINESS_RULE` | Backend message next to the action |
| other | `SERVER` | Message and retry |
| no response | `NETWORK` | "Unable to connect" and retry |

The displayed message is the backend's first (`message`, then `detail`), with a fallback text.

Data pages handle three states: **loading** (`LoadingSpinner`), **error with retry** (`ErrorBanner`) and
**empty** (`EmptyState`).

## 12. Interface and theme

| Element | Role |
|---|---|
| `components/ui/` | shadcn/ui code copied into the project, so it can be edited |
| Radix UI | Accessibility: focus, keyboard, ARIA attributes |
| Tailwind CSS 4 | Utility classes; colours declared as variables in `index.css` |
| `cn()` | Combines classes and resolves conflicts |
| `Shell` | Sidebar, top bar, user menu, content area |

The dark theme adds the `dark` class on `<html>`, which changes the colour variables.

## 13. Architecture decisions

| Decision | Benefit | Cost |
|---|---|---|
| Group by feature | Everything together, readable branches | Some types duplicated between `customers` and `orders` |
| TanStack Query for server data | Cache and states handled | Invalidation must be remembered |
| Zustand for the session only | Very little code, readable outside React (interceptors) | Not meant for server data |
| Two Axios instances | Explicit behaviour per need | Pick the right one for each call |
| Token in `localStorage` | Easy to understand | Readable by any script on the page |
| No code generator | Every layer is learnt by hand | Types must follow the contract |
| API contract as the only reference | Front and back decoupled | The contract must stay up to date |

---

To add a feature step by step, see [Conventions](03-conventions.md).
