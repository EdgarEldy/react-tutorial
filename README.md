# react-tutorial

A branch-by-branch tutorial for building a **React 19** frontend that consumes a REST API
with Axios and TanStack Query:

- the **business API** from [`spring-boot-tutorial`](https://github.com/EdgarEldy/spring-boot-tutorial):
  authentication, RBAC, categories, products, customers, orders and cart.

Spring Boot 3.5 / Spring Security 6 API secured with JWT. This document is the **complete
specification** of the project. It is written to be followed step by step, branch by branch.
Read it fully before writing any code.

## Table of contents

- [Backend contract](#backend-contract)
- [Tech stack](#tech-stack)
- [Branching strategy](#branching-strategy)
- [Project structure](#project-structure)
- [Working with the REST API](#working-with-the-rest-api)
- [Authentication and RBAC](#authentication-and-rbac)
- [Error handling](#error-handling)
- [Testing strategy](#testing-strategy)
- [feature/core-architecture](#featurecore-architecture)
- [feature/auth](#featureauth)
- [feature/rbac](#featurerbac)
- [feature/categories](#featurecategories)
- [feature/products](#featureproducts)
- [feature/customers](#featurecustomers)
- [feature/orders](#featureorders)
- [Order of work](#order-of-work)
- [Code conventions](#code-conventions)
- [Concepts covered](#concepts-covered)
- [How to follow this tutorial](#how-to-follow-this-tutorial)
- [Git commit convention](#git-commit-convention)
- [Agents and phases](#agents-and-phases)

---

## Backend contract

| Item | Value |
|---|---|
| Project | `spring-boot-tutorial` |
| Base URL | `import.meta.env.VITE_API_BASE_URL` = `/api/v1` |
| Auth header | `Authorization: Bearer <token>` |
| JWT lifetime | configurable; `expires_in` seconds returned in `AuthResponse` |
| Refresh token | opaque string in `AuthResponse.refresh_token`; sent as `Authorization: Bearer <refresh>` to `POST /api/v1/auth/refresh-token` |
| Response envelope | Every response is an `ApiResponse<T>`: `{ success, message, data, timestamp }` |
| Paginated lists | `data` is `PageResponse<T>`: `{ content, page, size, totalElements, totalPages }`; `page` is 0-based |
| Errors | `success: false`, a `message`, and in `data` an RFC 7807 `ProblemDetail`; validation errors add `fieldErrors` |
| JSON naming | snake_case (`unit_price`, `role_name`, `account_locked`) |
| Pagination params | `page` (0-based), `size`, `sort` (e.g. `productName,asc`) |

### Shared TypeScript models

```ts
interface ApiResponse<T>  { success: boolean; message: string; data: T; timestamp: string }
interface PageResponse<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number }
interface ProblemDetail   { type?: string; title: string; status: number; detail: string; instance: string;
                            fieldErrors?: Record<string, string> }
```

### JWT claims

```ts
interface JwtClaims {
  sub:         string;    // username (not email)
  roles:       string[];  // uppercase role names, e.g. ['ADMIN']
  permissions: string[];  // RESOURCE:ACTION strings, e.g. ['PRODUCT:READ']
  exp:         number;    // Unix timestamp (seconds)
  jti:         string;    // token ID (server-side blacklist key)
}
```

### Auth endpoints (`/api/v1/auth`)

| Method | Path | Body | Access | Notes |
|---|---|---|---|---|
| POST | `/api/v1/auth/register` | `RegisterRequest` | Public | Creates disabled account; sends 6-digit OTP by email; returns `UserResponse`; 422 if username/email taken |
| POST | `/api/v1/auth/activate-account` | `ActivateAccountRequest` | Public | Activates account with OTP; returns `UserResponse`; 400 on invalid/expired code |
| POST | `/api/v1/auth/login` | `LoginRequest` | Public | Returns `AuthResponse`; 401 for wrong credentials, locked or disabled account |
| POST | `/api/v1/auth/logout` | -- | Authenticated | Blacklists JWT server-side; call even if token is locally discarded |
| POST | `/api/v1/auth/refresh-token` | -- | Authenticated (refresh) | Pass refresh token as `Authorization: Bearer <refresh>`; returns new `AuthResponse` |
| GET | `/api/v1/auth/me` | -- | Authenticated | Returns `UserResponse` |
| POST | `/api/v1/auth/forgot-password` | `ForgotPasswordRequest` | Public | Sends reset link by email; always 200 |
| POST | `/api/v1/auth/reset-password?token=` | `ResetPasswordRequest` | Public | Token is a **query param**; body has `new_password` + `confirm_password`; 400 on invalid/expired token |

**Models:**

```ts
interface RegisterRequest        { first_name: string; last_name: string; username: string; email: string;
                                   password: string; confirm_password: string }
interface ActivateAccountRequest { email: string; activation_code: string }  // 6-digit numeric OTP
interface LoginRequest           { email: string; password: string }
interface AuthResponse           { access_token: string; token_type: string; refresh_token: string; expires_in: number }
interface ForgotPasswordRequest  { email: string }
interface ResetPasswordRequest   { new_password: string; confirm_password: string }
```

> **Activation flow**: after `POST /register`, the user receives a 6-digit OTP by email.
> `ActivateAccountPage` shows two fields: email + activation code. It calls `POST /activate-account`.

### Users endpoints (`/api/v1/users`) -- ADMIN required

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/api/v1/users` | -- | Paginated; `page`, `size`, `sort` |
| GET | `/api/v1/users/{id}` | -- | Detail with roles and permissions |
| PUT | `/api/v1/users/{id}` | `UpdateProfileRequest` | Updates username and/or email; 422 if already in use |
| DELETE | `/api/v1/users/{id}` | -- | |
| PATCH | `/api/v1/users/{id}/lock` | -- | Returns `UserResponse`; 422 if locking own account |
| PATCH | `/api/v1/users/{id}/unlock` | -- | Returns `UserResponse` |
| PATCH | `/api/v1/users/{id}/roles` | `UpdateUserRolesRequest` | Adds and removes roles in one call; returns updated `UserResponse` |

**Models:**

```ts
interface UserResponse           { id: number; first_name: string; last_name: string; username: string;
                                   email: string; enabled: boolean; account_locked: boolean; roles: RoleResponse[] }
interface UpdateProfileRequest   { username?: string; email?: string }
interface UpdateUserRolesRequest { add?: number[]; remove?: number[] }  // role ids
```

### Roles endpoints (`/api/v1/roles`) -- ADMIN required

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/api/v1/roles` | -- | Paginated (`PageResponse<RoleResponse>`); pass `size=1000` to load all |
| POST | `/api/v1/roles` | `RoleRequest` | |
| PUT | `/api/v1/roles/{id}` | `RoleRequest` | |
| DELETE | `/api/v1/roles/{id}` | -- | 422 if still assigned to users |
| PATCH | `/api/v1/roles/{roleId}/permissions` | `UpdateRolePermissionsRequest` | Adds and removes permissions in one call; returns updated `RoleResponse` |

**Models:**

```ts
interface PermissionResponse           { id: number; resource: string; action: string }
interface PermissionRequest            { resource: string; action: string }
interface RoleResponse                 { id: number; role_name: string; permissions: PermissionResponse[] }
interface RoleRequest                  { role_name: string }
interface UpdateRolePermissionsRequest { add?: number[]; remove?: number[] }  // permission ids
```

> **Partial update rules** (`PATCH /users/{id}/roles` and `PATCH /roles/{roleId}/permissions`):
> both `add` and `remove` are optional arrays of ids. Both missing or empty -> 400. Same id in
> both -> 400. Adding an already-assigned id or removing an unassigned one -> no error, no effect.
> The UI sends only the diff: `add` holds newly checked ids, `remove` the unchecked ones.

### Permissions endpoints (`/api/v1/permissions`) -- ADMIN required

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/api/v1/permissions` | -- | Paginated; pass `size=1000` to load all |
| POST | `/api/v1/permissions` | `PermissionRequest` | |
| DELETE | `/api/v1/permissions/{id}` | -- | 422 if still assigned to a role |

### Categories (`/api/v1/categories`)

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/v1/categories` | Public | Paginated; `products` is empty in the list |
| GET | `/api/v1/categories/{id}` | Public | Detail with `products` filled |
| POST | `/api/v1/categories` | ADMIN | Body `CategoryRequest`; 201 |
| PUT | `/api/v1/categories/{id}` | ADMIN | Body `CategoryRequest` |
| DELETE | `/api/v1/categories/{id}` | ADMIN | 422 if category still has products |

**Models:**

```ts
interface CategoryRequest  { category_name: string }
interface CategoryResponse { id: number; category_name: string; created_at: string; updated_at: string;
                             products: ProductResponse[] }
```

### Products (`/api/v1/products`)

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/v1/products` | Public | Paginated; filters: `categoryId`, `productName`, `minPrice`, `maxPrice`; `sort` |
| GET | `/api/v1/products/{id}` | Public | Detail |
| POST | `/api/v1/products` | ADMIN | Body `ProductRequest`; 404 if category not found |
| PUT | `/api/v1/products/{id}` | ADMIN | Body `ProductRequest`; 409 on concurrent modification |
| DELETE | `/api/v1/products/{id}` | ADMIN | |

**Models:**

```ts
interface ProductRequest       { category_id: number; product_name: string; unit_price: number; description?: string }
interface ProductResponse      { id: number; product_name: string; unit_price: number; description: string;
                                 active: boolean; category_id: number; category_name: string;
                                 images: ProductImageResponse[] }
interface ProductImageResponse { id: number; image_url: string; alt_text: string;
                                 is_primary: boolean; display_order: number }
```

### Customers (`/api/v1/customers`)

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/v1/customers` | Authenticated | Paginated; optional `search` by name |
| GET | `/api/v1/customers/{id}` | Authenticated | Detail; `products` and `total` filled |
| GET | `/api/v1/customers/{id}/orders` | Authenticated | Paginated `OrderResponse`; 404 if customer not found |
| POST | `/api/v1/customers` | ADMIN | Body `CustomerRequest`; email must be unique |
| PUT | `/api/v1/customers/{id}` | ADMIN | Body `CustomerRequest` |
| DELETE | `/api/v1/customers/{id}` | ADMIN | |

**Models:**

```ts
interface CustomerRequest        { first_name: string; last_name: string; telephone: string;
                                   email: string; address: string }
interface CustomerResponse       { id: number; first_name: string; last_name: string; telephone: string;
                                   email: string; address: string; products: OrderedProductResponse[]; total: number }
interface OrderedProductResponse { order_id: number; product_id: number; product_name: string;
                                   unit_price: number; quantity: number; total: number }
```

`products` holds one line per order: a product ordered twice gives two lines, each with its own
`order_id`, `quantity` and line `total`. A customer without any order has an empty `products` list
and `total` of 0.

### Orders (`/api/v1/orders`)

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/v1/orders` | Authenticated | Paginated; filters: `customerId`, `productId` |
| GET | `/api/v1/orders/{id}` | Authenticated | Detail with `customer` and `product` embedded |
| POST | `/api/v1/orders` | Authenticated | **Cart checkout** -- no request body; creates an order from the user's current cart |
| PUT | `/api/v1/orders/{id}` | ADMIN | Body `OrderRequest`; returns updated `OrderResponse` |
| DELETE | `/api/v1/orders/{id}` | ADMIN | |
| PATCH | `/api/v1/orders/{id}/status` | ADMIN | Body `OrderStatusUpdateRequest`; returns updated `OrderResponse` |

**Models:**

```ts
interface OrderRequest             { customer_id: number; product_id: number; quantity: number }
interface OrderStatusUpdateRequest { status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' }
interface OrderResponse            { id: number; order_number: string;
                                     status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
                                     customer: OrderCustomerResponse; product: ProductResponse;
                                     quantity: number; total_amount: number;
                                     items: OrderItemResponse[] }
interface OrderCustomerResponse    { id: number; first_name: string; last_name: string;
                                     telephone: string; email: string; address: string }
interface OrderItemResponse        { id: number; product_id: number; product_name: string;
                                     unit_price: number; quantity: number; subtotal: number }
```

> **Creating an order** requires using the Cart API first:
> 1. `POST /api/v1/cart/items` to add products to the cart.
> 2. `POST /api/v1/orders` (no body) to checkout and create the order.
> `OrderFormDialog` manages this two-step flow.

### Cart (`/api/v1/cart`) -- Authenticated

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/api/v1/cart` | -- | Returns the authenticated user's current cart |
| POST | `/api/v1/cart/items` | `CartItemRequest` | Adds an item; returns updated `CartResponse` |
| PATCH | `/api/v1/cart/items/{itemId}` | `CartItemUpdateRequest` | Updates quantity; returns updated `CartResponse` |
| DELETE | `/api/v1/cart/items/{itemId}` | -- | Removes one item; returns updated `CartResponse` |
| DELETE | `/api/v1/cart` | -- | Clears all items; returns updated `CartResponse` |

**Models:**

```ts
interface CartItemRequest       { product_id: number; quantity: number }
interface CartItemUpdateRequest { quantity: number }
interface CartItemResponse      { id: number; product_id: number; product_name: string;
                                  unit_price: number; quantity: number; subtotal: number }
interface CartResponse          { id: number; items: CartItemResponse[]; total: number }
```

### Validation rules (mirror as form rules)

| Field | Rule |
|---|---|
| `email` | Required, valid email format |
| `username` | Required, 3-50 characters |
| `password`, `new_password` | Required, at least 1 character (backend enforces policy) |
| `confirm_password` | Required, must match `password` / `new_password` |
| `activation_code` | Required, exactly 6 digits |
| `role_name` | Required (not blank) |
| `resource`, `action` | Required (not blank) |
| `category_name`, `product_name`, `address` | Required (not blank) |
| `unit_price` | Required, greater than 0 |
| `category_id`, `customer_id`, `product_id` | Required |
| `telephone` | Required, matches `^\+?[0-9()\-\s]{7,20}$` |
| `quantity` | Required, integer, greater than 0 |
| `first_name`, `last_name` | Required (not blank) |

### Business rules the UI must enforce

| Rule | Where |
|---|---|
| Registration creates a disabled account; user receives a 6-digit OTP by email | `ActivateAccountPage`: two fields (email + code) |
| A locked account cannot log in | Login form: show backend message from 401 |
| The 401 on login is the same for wrong email and wrong password (no user enumeration) | Show backend message as-is; no redirect |
| `logout` must call the backend then clear the session even if the call failed | `auth.store.ts clearToken()` |
| An admin cannot lock their own account | Disable the lock button on the current user's row; backend also returns 422 |
| Deleting a role / permission still assigned returns 422 | Show backend message; keep the row |
| Role permissions and user roles are saved as a diff (`add` / `remove`) in one PATCH | Checkbox dialog; Save disabled while nothing changed |
| Deleting a category with products returns 422 | Show backend message; keep the row |
| Creating an order requires adding items to the cart first, then calling `POST /orders` | `OrderFormDialog`: cart + checkout two-step flow |
| `total_amount` of an order is computed by the server | Show a preview in the dialog; display the server's `total_amount` once the order is saved |
| A product PUT can return 409 (modified elsewhere) | Show message, keep dialog open, offer to reload |
| Passwords and tokens are never logged, displayed or stored beyond the JWT | All auth flows |

---

## Tech stack

| Component | Choice |
|---|---|
| Framework | **React 19**, function components only |
| Language | TypeScript, `strict` mode |
| Build tool | Vite 6 |
| HTTP | Axios with two instances: `api` (Bearer token) and `publicApi` (no auth) |
| Server state | TanStack Query v5 (`useQuery`, `useMutation`, `QueryClient`) |
| Client state | Zustand (auth store) |
| UI | shadcn/ui (Radix UI + Tailwind CSS v4) |
| Forms | React Hook Form + Zod |
| Routing | React Router v7 (`createBrowserRouter`, lazy feature routes) |
| Notifications | react-hot-toast |
| Tests | Vitest + React Testing Library + MSW |
| Containerization | Docker (multi-stage build, nginx), docker-compose |
| CI/CD | GitHub Actions |

---

## Branching strategy

| Branch | Role |
|---|---|
| `master` | Stable code. No direct commits, only merges from `develop`. |
| `develop` | Integration branch. |
| `feature/core-architecture` | Project scaffold, Axios instances, interceptors, layout shell, theme, Docker, CI. |
| `feature/auth` | Login, register, activation (OTP), forgot/reset password, session, profile, RBAC primitives. |
| `feature/rbac` | Administration of users, roles and permissions, and the assignments between them. |
| `feature/categories` | Category list, detail and CRUD. |
| `feature/products` | Product list with filters, and CRUD. |
| `feature/customers` | Customer list, detail, orders of a customer, and CRUD. |
| `feature/orders` | Order list, detail, status management, cart and CRUD. |

Create `master`, then `develop` from it, then the first feature branch from `develop`.
Each branch merges directly into `develop`. A single PR from `develop` to `master` closes
the tutorial; CI runs on that PR only. Never delete any branch.

---

## Project structure

Follows the **Bulletproof React** structure (https://github.com/alan2207/bulletproof-react),
adapted for TanStack Query v5, Zustand and shadcn/ui.

```
react-tutorial/
├── src/
│   ├── app/
│   │   ├── index.tsx          (root component: QueryClientProvider + RouterProvider + Toaster; session restore)
│   │   └── router.tsx         (createBrowserRouter with lazy feature routes)
│   ├── lib/
│   │   ├── axios.ts           (api instance: Bearer + error interceptor; publicApi: no auth)
│   │   ├── queryClient.ts     (TanStack QueryClient)
│   │   ├── jwt.ts             (decodes JWT payload: sub, roles, permissions, exp, jti)
│   │   ├── errorMapper.ts     (status + ProblemDetail -> AppError)
│   │   ├── toast.ts           (react-hot-toast wrapper)
│   │   └── utils.ts           (cn() + formatMoney)
│   ├── stores/
│   │   └── auth.store.ts      (Zustand: token, claims, roles, permissions, isAuthenticated, isAdmin, currentUser)
│   ├── hooks/
│   │   ├── useAuth.ts         (returns Zustand auth slice)
│   │   ├── useHasRole.ts      (returns boolean)
│   │   ├── useHasPermission.ts
│   │   └── usePagination.ts   (page/size/sort state adapter)
│   ├── components/
│   │   ├── auth/              (ProtectedRoute, RoleRoute, HasRole, HasPermission)
│   │   ├── layout/            (Shell.tsx, NotFound.tsx)
│   │   └── ui/                (shadcn primitives + PageHeader, EmptyState, ErrorBanner, LoadingSpinner, ConfirmDialog)
│   ├── types/
│   │   └── api.ts             (ApiResponse, PageResponse, ProblemDetail, AppError)
│   └── features/
│       ├── auth/
│       │   ├── api/           (auth.service.ts + useAuth hooks)
│       │   ├── components/
│       │   ├── pages/         (LoginPage, RegisterPage, ActivateAccountPage,
│       │   │                   ForgotPasswordPage, ResetPasswordPage, ProfilePage)
│       │   ├── types/
│       │   └── auth.routes.tsx
│       ├── users/
│       │   ├── api/           (users.service.ts + useUsers.ts + useUserMutations.ts)
│       │   ├── dialogs/       (EditUserDialog, ManageRolesDialog)
│       │   ├── pages/         (UsersPage)
│       │   ├── types/
│       │   └── users.routes.tsx
│       ├── roles/
│       │   ├── api/
│       │   ├── dialogs/       (RoleFormDialog, ManagePermissionsDialog)
│       │   ├── pages/         (RolesPage)
│       │   ├── types/
│       │   └── roles.routes.tsx
│       ├── permissions/
│       │   ├── api/
│       │   ├── dialogs/       (PermissionFormDialog)
│       │   ├── pages/         (PermissionsPage)
│       │   ├── types/
│       │   └── permissions.routes.tsx
│       ├── categories/
│       │   ├── api/
│       │   ├── dialogs/       (CategoryFormDialog)
│       │   ├── pages/         (CategoriesPage, CategoryDetailPage)
│       │   ├── types/
│       │   └── categories.routes.tsx
│       ├── products/
│       │   ├── api/
│       │   ├── components/
│       │   ├── dialogs/       (ProductFormDialog)
│       │   ├── pages/         (ProductsPage, ProductDetailPage)
│       │   ├── types/
│       │   └── products.routes.tsx
│       ├── customers/
│       │   ├── api/
│       │   ├── dialogs/       (CustomerFormDialog)
│       │   ├── pages/         (CustomersPage, CustomerDetailPage)
│       │   ├── types/
│       │   └── customers.routes.tsx
│       └── orders/
│           ├── api/           (orders.service.ts + cart.service.ts + hooks)
│           ├── dialogs/       (OrderFormDialog)
│           ├── pages/         (OrdersPage, OrderDetailPage)
│           ├── types/
│           └── orders.routes.tsx
├── contracts/
│   ├── business.openapi.json  (downloaded from /v3/api-docs, NEVER hand-edit)
│   └── API_CONTRACT.md        (sole source of truth for types and endpoints)
├── vite.config.ts             (proxy /api/v1 -> http://localhost:8080)
├── Dockerfile
├── docker-compose.yml
├── .github/workflows/ci.yml
├── package.json
└── README.md
```

Each `features/<name>/api/` folder contains: `<name>.service.ts` (Axios wrappers that unwrap
`ApiResponse<T>`), `use<Name>.ts` (TanStack Query `useQuery` wrappers) and `use<Name>Mutations.ts`
(`useMutation` wrappers). There is no code generator: all files are written by hand.

---

## Working with the REST API

- **Single base URL.** `import.meta.env.VITE_API_BASE_URL` (`/api/v1`), proxied in development to
  `http://localhost:8080` by Vite. Never hard-code the host.
- **Two Axios instances** in `src/lib/axios.ts`. `api` adds `Authorization: Bearer <token>` via a
  request interceptor and is used for all authenticated calls. `publicApi` sends no auth header
  and is used for login, register, forgot-password and activate-account.
- **One service per resource.** `auth.service.ts`, `categories.service.ts`, etc. are the only
  files that call Axios for that resource. Components never call Axios directly.
- **Unwrap the envelope in the service.** Services return `res.data.data` (the inner `data` of
  `ApiResponse<T>`); components never see the envelope. Paginated lists return `PageResponse<T>`.
- **Typed everywhere.** No `any`. Every Axios call is typed with the models above.
- **Query parameters** are built as plain objects passed to Axios `params`; omit falsy values
  (`''`, `undefined`, `null`) before sending.
- **Pagination.** The backend `page` param is 0-based. `usePagination` adapts local page / size /
  sort state to Axios params and resets page to 0 when filters change.
- **Select options** (categories in the product dialog, roles and permissions in assignment dialogs)
  load with a large `size` to get all items at once.
- **Money** (`unit_price`, `total_amount`, `total`, `subtotal`) is displayed with `formatMoney`
  from `src/lib/utils.ts`; arithmetic for previews is clearly labelled as an estimate.
- After a successful mutation, call `queryClient.invalidateQueries({ queryKey: [...] })` so
  TanStack Query re-fetches and the user sees fresh data.

---

## Authentication and RBAC

### The access model

The backend implements **role-based access control with permissions**:

- A user has **roles** (many-to-many); a role has **permissions** (many-to-many).
- A role is identified by `role_name` (e.g. `ADMIN`, `USER`).
- A permission is a pair `resource` + `action` (e.g. `PRODUCT` + `READ`), combined as `RESOURCE:ACTION`.
- The JWT carries the result in its claims: `sub` (the username), `jti`, `roles`, `permissions`, `iat` and `exp`.

### Session

- `login` returns `{ access_token, refresh_token, expires_in }`. Store `access_token` in
  `localStorage` under a single key; `src/lib/jwt.ts` decodes its payload (base64url -> JSON,
  no signature check: the backend is the authority) into `JwtClaims`.
- `src/stores/auth.store.ts` (Zustand) exposes: `token`, `claims`, `roles`, `permissions`,
  `isAuthenticated`, `isAdmin` (`roles` contains `ADMIN`), `currentUser` (loaded from
  `GET /auth/me` right after login), `setToken(token)`, `clearToken()`.
- **Roles and permissions used by the UI come from the JWT claims**, not from `/auth/me`.
- On application start, if a stored token is still valid, rebuild the session from it and call
  `/auth/me`; if the call fails, clear the session.
- When the backend answers `401`, clear the session, preserve the target URL, redirect to
  `/login`, and return there after a successful login.
- `logout` calls `POST /api/v1/auth/logout` (so the token is blacklisted), then clears the
  session even if the call failed, and navigates to `/login`.

### RBAC primitives

All primitives read from `auth.store.ts`, so the UI reacts when the session changes.

| Primitive | Use |
|---|---|
| `useAuth()` | Hook returning the full auth store slice |
| `useHasRole(role)` | Returns `true` when the current user holds that role (case-insensitive) |
| `useHasPermission(perm)` | Returns `true` when the user holds `RESOURCE:ACTION` |
| `<ProtectedRoute>` | Requires a valid session; otherwise redirects to `/login?returnUrl=...` |
| `<RoleRoute role="ADMIN">` | Requires the specified role |
| `<HasRole role="ADMIN">` | Renders children only when the user holds the role |
| `<HasPermission permission="PRODUCT:WRITE">` | Renders children only when the user holds the permission |

### Authorization rules applied in the UI

| Area | Rule |
|---|---|
| Register, activate, login, forgot/reset password | Public |
| Categories and products (read) | Public: reachable without logging in |
| Customers and orders (read) | Authenticated: behind `<ProtectedRoute>` |
| Create, update, delete: categories, products, customers, orders | Role `ADMIN`: action buttons wrapped in `<HasRole role="ADMIN">` |
| Administration (users, roles, permissions) | Role `ADMIN`: routes behind `<RoleRoute role="ADMIN">`; "Administration" menu hidden for other users |
| Own profile (view, edit username and email) | Any authenticated user |

---

## Error handling

`AppError { kind, status, message, fieldErrors? }` where `kind` is one of:
`VALIDATION`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `BUSINESS_RULE`, `SERVER`, `NETWORK`.

| HTTP | AppError.kind | UI behaviour |
|---|---|---|
| 400 | `VALIDATION` | Map `fieldErrors` onto form fields with `setError`; show `message` inline; dialog stays open |
| 401 | `UNAUTHENTICATED` | Clear session, redirect to `/login` with `returnUrl`. **Exception**: 401 from `POST /api/v1/auth/login` -> show message on the form, no redirect |
| 403 | `FORBIDDEN` | Toast notification |
| 404 | `NOT_FOUND` | Not-found state on detail pages; "item no longer exists" in edit dialogs |
| 409 | `CONFLICT` | Show message, keep dialog open, offer to reload (product modified elsewhere) |
| 422 | `BUSINESS_RULE` | Show backend message inline; keep dialog / row as-is |
| 5xx | `SERVER` | Generic message + retry |
| 0 | `NETWORK` | "Unable to connect" + retry |

The user-facing text comes from the error body when present (`message` of `ApiResponse`, or `detail`
of `ProblemDetail`), falling back to a generic text only when the body is missing.

Every list and detail page has three explicit states: **loading**, **error** (with retry), **empty**.

---

## Testing strategy

Every branch ships its tests before the merge into `develop`.

| Layer | Tool | What it verifies |
|---|---|---|
| Services | MSW handlers + `renderHook` with `QueryClient` wrapper | Each service function sends the right method, URL, params and body; unwraps `ApiResponse`; propagates errors as `AppError` |
| Error mapper | Vitest unit tests | Every HTTP status -> correct `AppError.kind`; tolerant parsing of missing bodies |
| Axios interceptor | MSW + `renderHook` | 401 triggers session clear and redirect; other statuses delegate to the mapper |
| JWT and auth store | Vitest unit tests | `jwt.ts` decoding (roles, permissions, exp); every store action (`setToken`, `clearToken`, `logout`) |
| RBAC primitives | RTL + `renderHook` | `useHasRole`, `useHasPermission`; `<ProtectedRoute>` redirects; `<HasRole>` / `<HasPermission>` show or hide content |
| Components | RTL + `userEvent`, MSW | Loading / error / empty / data states; form validation; dialogs (open, submit, stay open on error, close on success); ADMIN-only actions hidden for other roles |

Tests live in `*.test.tsx` / `*.test.ts` next to the source file. No real backend required: MSW
intercepts all HTTP at the network layer. `describe` / `it` blocks throughout.

---

## feature/core-architecture

### Tasks

- [ ] Init Vite 6 + React 19 + TypeScript strict in the existing repository (`npm create vite@latest . -- --template react-ts`)
- [ ] Install and configure Tailwind CSS v4
- [ ] Install shadcn/ui and init (`npx shadcn@latest init`)
- [ ] Install Axios + configure `src/lib/axios.ts`: `api` (Bearer token via request interceptor + error interceptor) and `publicApi` (no auth)
- [ ] Install TanStack Query v5 + configure `src/lib/queryClient.ts` with a global `onError` handler
- [ ] Install Zustand + scaffold `src/stores/auth.store.ts`: `token`, `claims`, `roles`, `permissions`, `isAuthenticated`, `isAdmin`, `currentUser`, `setToken`, `clearToken`
- [ ] Install React Router v7 + scaffold `src/app/router.tsx`: `createBrowserRouter`, lazy feature routes, shell layout
- [ ] Install react-hot-toast + configure `src/lib/toast.ts`
- [ ] Install Vitest + React Testing Library + MSW
- [ ] `src/types/api.ts` -- `ApiResponse`, `PageResponse`, `ProblemDetail`, `AppError`, `ErrorKind`
- [ ] `src/lib/errorMapper.ts` -- status code + `ProblemDetail` -> `AppError`
- [ ] `src/lib/jwt.ts` -- decode JWT payload (base64url -> `JwtClaims`; no signature check)
- [ ] `src/lib/utils.ts` -- `cn()` (Tailwind class merge) + `formatMoney()`
- [ ] `src/lib/axios.ts` -- complete with error interceptor: `AxiosError` -> `AppError`; 401 clears session and redirects
- [ ] `src/hooks/useAuth.ts`, `useHasRole.ts`, `useHasPermission.ts`, `usePagination.ts`
- [ ] `src/components/auth/` -- `ProtectedRoute.tsx`, `RoleRoute.tsx`, `HasRole.tsx`, `HasPermission.tsx`
- [ ] `src/components/layout/Shell.tsx` -- dark sidebar, sticky toolbar, `<Outlet />`
- [ ] `src/components/layout/NotFound.tsx`
- [ ] `src/components/ui/` -- `ConfirmDialog`, `PageHeader`, `EmptyState`, `LoadingSpinner`, `ErrorBanner`
- [ ] `src/app/index.tsx` -- `QueryClientProvider`, `RouterProvider`, `Toaster`; session restore on mount
- [ ] `vite.config.ts` -- proxy `/api/v1` -> `http://localhost:8080`
- [ ] `.github/workflows/ci.yml` -- install, lint, test, build on every push and PR
- [ ] `Dockerfile` (multi-stage: Node build, then nginx serving `dist`) + `nginx.conf` + `docker-compose.yml`

---

## feature/auth

Depends on `feature/core-architecture`.

### Screens

| Route | Operation | Behaviour |
|---|---|---|
| `/login` | `POST /api/v1/auth/login` | Email + password; on success store the token, load `/auth/me`, go to the return URL or `/`. Links to register and forgot password. |
| `/register` | `POST /api/v1/auth/register` | First name, last name, username, email, password + confirmation (client-side match); on success show "check your email for the activation code". |
| `/activate-account` | `POST /api/v1/auth/activate-account` | Two fields: email + 6-digit OTP. On success go to `/login`. On 400 show the backend message. |
| `/forgot-password` | `POST /api/v1/auth/forgot-password` | Email only. Always show the same neutral confirmation message. |
| `/reset-password?token=` | `POST /api/v1/auth/reset-password?token=` | New password + confirmation (client-side match); token from query string; on success go to `/login`. |
| `/profile` (authenticated) | `GET /auth/me`, `PUT /users/{id}` | Shows account info (username, email, status), the user's **roles and permissions** from the JWT claims, and an edit dialog for username and email. |

### Tasks

- [ ] Complete `src/stores/auth.store.ts` -- full Zustand slice with `setToken(token)`, `clearToken()`, and session-restore logic
- [ ] `src/features/auth/api/auth.service.ts` -- `login`, `register`, `activateAccount`, `logout`, `refreshToken`, `forgotPassword`, `resetPassword`, `getCurrentUser`
- [ ] `src/features/auth/types/` -- all auth request/response interfaces
- [ ] `LoginPage.tsx` -- 401 shows backend message inline; no redirect loop
- [ ] `RegisterPage.tsx` -- 400 maps `fieldErrors` onto form fields
- [ ] `ActivateAccountPage.tsx` -- email + 6-digit OTP; 400 shows backend message
- [ ] `ForgotPasswordPage.tsx` -- always the same neutral confirmation message
- [ ] `ResetPasswordPage.tsx` -- token from `useSearchParams`; 400 shows backend message
- [ ] `ProfilePage.tsx` -- roles and permissions from JWT claims; edit dialog for username and email
- [ ] `src/features/auth/auth.routes.tsx` -- auth routes + protected shell wired into `src/app/router.tsx`
- [ ] Tests: JWT decoding, session restore, every store action, auth service calls, login 401 stays on the form, return-URL handling, guards and conditional-render components

---

## feature/rbac

Depends on `feature/auth`. Everything here is reserved to the `ADMIN` role: `/users`, `/roles` and
`/permissions` routes sit behind `<RoleRoute role="ADMIN">`. There is no `/admin` prefix.

### Screens

| Route | Operations | Screens |
|---|---|---|
| `/users` | `GET /users`, `GET /users/{id}`, `PUT /users/{id}`, `PATCH /lock`, `PATCH /unlock`, `DELETE` | Paginated table (username, email, enabled, locked), edit dialog, lock/unlock and delete with confirmation. |
| User roles | `GET /users/{id}`, `GET /roles`, `PATCH /users/{id}/roles` | "Manage roles" dialog: all roles as checkboxes, pre-checked for currently assigned ones; Save sends the diff (`add` / `remove`). |
| `/roles` | `GET /roles`, `POST /roles`, `PUT /roles/{id}`, `DELETE /roles/{id}` | Table of roles with their permissions, create/edit dialog, delete with confirmation. |
| Role permissions | `GET /permissions`, `PATCH /roles/{roleId}/permissions` | "Manage permissions" dialog: all permissions as checkboxes; Save sends the diff. |
| `/permissions` | `GET /permissions`, `POST /permissions`, `DELETE /permissions/{id}` | Table (`resource`, `action`, combined `RESOURCE:ACTION`), create dialog, delete with confirmation. |

### Tasks

- [ ] `src/features/users/api/users.service.ts` + `useUsers.ts` + `useUserMutations.ts` + types
- [ ] `UsersPage.tsx` -- paginated table; lock/unlock/delete actions disabled for the current user's own row
- [ ] `EditUserDialog.tsx` + `ManageRolesDialog.tsx` -- checkbox list; Save sends `{ add, remove }`; disabled while nothing changed
- [ ] `src/features/roles/api/roles.service.ts` + hooks + types
- [ ] `RolesPage.tsx` + `RoleFormDialog.tsx` + `ManagePermissionsDialog.tsx`
- [ ] `src/features/permissions/api/permissions.service.ts` + hooks + types
- [ ] `PermissionsPage.tsx` + `PermissionFormDialog.tsx`
- [ ] An admin cannot lock or delete their own account: disable those actions on their own row
- [ ] 422 on delete (role or permission still assigned): show backend message, keep the row
- [ ] Tests: assignment dialogs update from the returned entity; own-account protection; 422 display; non-admin denied on RBAC routes

---

## feature/categories

Depends on `feature/core-architecture`.

| Operation | Screen / action |
|---|---|
| `GET /categories` | Paginated table (public) |
| `GET /categories/{id}` | Detail page listing the category and its products (public) |
| `POST /categories` | Create dialog (`category_name`), ADMIN only |
| `PUT /categories/{id}` | Edit dialog, pre-filled from the list row, ADMIN only |
| `DELETE /categories/{id}` | Delete with confirmation, ADMIN only |

### Tasks

- [ ] `src/features/categories/api/categories.service.ts` + `useCategories.ts` + `useCategoryMutations.ts` + types
- [ ] `CategoriesPage.tsx` -- paginated table; CRUD actions behind `<HasRole role="ADMIN">`
- [ ] `CategoryDetailPage.tsx` -- category info + product list (`products` is empty in the list endpoint)
- [ ] `CategoryFormDialog.tsx` -- create and edit
- [ ] 422 on delete (category still has products): show backend message, keep the row
- [ ] Expose the categories service to the products feature for the category select in dialogs
- [ ] Tests: list states (loading, error, empty, data); dialog validation and error display; delete rejection path

---

## feature/products

Depends on `feature/categories`.

| Operation | Screen / action |
|---|---|
| `GET /products` | Paginated table with filters (public) |
| `GET /products/{id}` | Detail page |
| `POST /products` | Create dialog: `product_name`, `unit_price`, `description`, `category_id` (select), ADMIN only |
| `PUT /products/{id}` | Edit dialog, ADMIN only |
| `DELETE /products/{id}` | Delete with confirmation, ADMIN only |

### Tasks

- [ ] `src/features/products/api/products.service.ts` + `useProducts.ts` + `useProductMutations.ts` + types
- [ ] `ProductsPage.tsx` -- filters: category select, name search (debounced), `minPrice`, `maxPrice`; any change resets to page 0; empty filters not sent
- [ ] `ProductDetailPage.tsx` -- product info + primary image; `active` badge; list of images
- [ ] `ProductFormDialog.tsx` -- `unit_price` greater than 0; category select reuses `categories.service.ts`
- [ ] The table shows `category_name` from the product response (no extra call per row)
- [ ] `unit_price` displayed with `formatMoney`
- [ ] Handle 409 on update: show message, keep dialog open, offer to reload
- [ ] Tests: filter parameters; empty filters omitted; form validation; 409 handling

---

## feature/customers

Depends on `feature/core-architecture`.

| Operation | Screen / action |
|---|---|
| `GET /customers` | Paginated table with name search, authenticated |
| `GET /customers/{id}` | Detail page: customer data and ordered products |
| `GET /customers/{id}/orders` | Paginated orders on the detail page |
| `POST /customers` | Create dialog, ADMIN only |
| `PUT /customers/{id}` | Edit dialog, ADMIN only |
| `DELETE /customers/{id}` | Delete with confirmation, ADMIN only |

### Tasks

- [ ] `src/features/customers/api/customers.service.ts` + `useCustomers.ts` + `useCustomerMutations.ts` + types
- [ ] `CustomersPage.tsx` -- paginated table behind `<ProtectedRoute>`; name search
- [ ] `CustomerDetailPage.tsx` -- customer info card (with overall `total`); `products` as `OrderedProductResponse[]` (one row per order line, keyed by `order_id`); paginated orders section
- [ ] `CustomerFormDialog.tsx` -- required fields; valid email; telephone pattern; 422 (duplicate email) shows backend message
- [ ] Tests: list states; dialog validation; 422 duplicate email; customer detail with order lines

---

## feature/orders

Depends on `feature/products` and `feature/customers`.

| Operation | Screen / action |
|---|---|
| `GET /orders` | Paginated table with `customerId` and `productId` filters, authenticated |
| `GET /orders/{id}` | Detail page with customer and product embedded |
| `POST /orders` | Cart checkout (no body): add items to cart first, then create the order |
| `PUT /orders/{id}` | Edit dialog, ADMIN only |
| `PATCH /orders/{id}/status` | Status update (PENDING / CONFIRMED / CANCELLED), ADMIN only |
| `DELETE /orders/{id}` | Delete with confirmation, ADMIN only |

### Tasks

- [ ] `src/features/orders/api/cart.service.ts` -- `getCart`, `addItem`, `updateItem`, `removeItem`, `clearCart`
- [ ] `src/features/orders/api/orders.service.ts` -- `getOrders`, `getOrder`, `checkout`, `updateOrder`, `updateStatus`, `deleteOrder`
- [ ] `src/features/orders/api/useCart.ts` + `useOrders.ts` + `useOrderMutations.ts`
- [ ] Types for `CartResponse`, `CartItemResponse`, `OrderResponse`, `OrderItemResponse`, `OrderStatusUpdateRequest`
- [ ] `OrdersPage.tsx` -- paginated table behind `<ProtectedRoute>`; `customerId` and `productId` filters; `status` badge
- [ ] `OrderDetailPage.tsx` -- customer and product embedded; `order_number`; `total_amount`; `items` list
- [ ] `OrderFormDialog.tsx` -- two-step flow: (1) load the current cart, allow adding / removing items (product select + quantity); (2) checkout button calls `POST /api/v1/orders`; preview `total` clearly labelled as an estimate; display server's `total_amount` once the order is saved
- [ ] Status update action on the detail page and list (ADMIN only, `<HasRole>` gate)
- [ ] Customer and product selects reuse their respective services (large `size`)
- [ ] Tests: cart two-step flow; filter parameters; preview vs server `total_amount`; status update; dialog error display

---

## Order of work

1. `feature/core-architecture` -> merge into `develop`
2. `feature/auth` (depends on `core-architecture`) -> merge into `develop`
3. `feature/rbac` (depends on `auth`) -> merge into `develop`
4. `feature/categories` (depends on `core-architecture`) -> merge into `develop`
5. `feature/products` (depends on `categories`) -> merge into `develop`
6. `feature/customers` (depends on `core-architecture`) -> merge into `develop`
7. `feature/orders` (depends on `products`, `customers`) -> merge into `develop`
8. `develop` -> `master` (single PR; CI runs here)

---

## Code conventions

- **No `any`** -- no non-null assertions (`!`) to silence the compiler. Treat strict errors as real errors.
- **JSDoc on every exported function and hook.** Multi-line JSDoc explaining WHY the function exists,
  non-obvious decisions, `@param` and `@returns`. Private helpers follow the same rule. Keep descriptions pedagogical.
- **Pedagogical inline comments are encouraged.** Add a `//` above any expression introducing a concept
  a student might not know or explaining non-obvious behaviour.
  Good: `// TanStack Query caches by queryKey; changing it triggers a new fetch`
  Bad: `// this fetches the data`
- **Components never call Axios directly** -- always go through the feature service.
- **Services never contain UI logic** -- no toast, no navigation.
- **Dialogs use shadcn `<Dialog>`** with `<Input>` / `<Select>` inside `<FormItem>` from
  React Hook Form + shadcn `<Form>`. Use `className="w-full"` on fields.
- **Never read backend source code** -- only `contracts/` files are allowed as specification.
- **Models mirror the API JSON exactly**, snake_case included. No mapping layer.
- **Smart / dumb split.** Page components fetch data and orchestrate. Presentational components
  receive props and emit callbacks. Hooks are the bridge.
- **Authorization checks go through the RBAC primitives** (`useHasRole`, `useHasPermission`,
  `<HasRole>`, `<RoleRoute>`); never compare role or permission strings ad hoc in components.
- After a successful mutation, call `queryClient.invalidateQueries({ queryKey: [...] })`.
- Never log tokens or passwords, never display them, never put the token in a URL.

---

## Concepts covered

### HTTP and REST
- Consuming a REST API with Axios; shared `ApiResponse<T>` / `PageResponse<T>` envelopes
- Two Axios instances: authenticated (`api`) and public (`publicApi`); request interceptor adds the Bearer token
- Response interceptor maps `AxiosError` to a typed `AppError`
- Query params as plain objects; omitting empty filters

### Authentication and session
- JWT without a library: base64url decode, claims extraction, expiry check
- `localStorage` for token storage; session restore at startup
- Zustand `auth.store.ts` as single source of truth: `token`, `claims`, `isAuthenticated`, `isAdmin`, `currentUser`
- Login, logout (server-side blacklist), registration with OTP activation, forgot/reset password flow, refresh token

### TanStack Query
- `useQuery` for data fetching: `queryKey`, `queryFn`, `staleTime`, `enabled`
- `useMutation` for side effects: `onSuccess`, `onError`
- `queryClient.invalidateQueries` to synchronise caches after mutations
- `QueryClient` global `onError` handler for unhandled server errors

### Zustand
- Defining a typed store with `create` and `set`
- Selector pattern to avoid unnecessary re-renders
- Combining server state (TanStack Query) with client state (Zustand auth)

### Forms
- React Hook Form + Zod: schema-driven validation; typed `useForm<T>`
- `setError` to map backend `fieldErrors` onto form fields after a 400
- Disabling submit during in-flight mutations with `mutation.isPending`
- Password-match cross-field validation with Zod `refine`

### Routing
- React Router v7 `createBrowserRouter` and lazy feature routes with `React.lazy`
- Route protection with wrapper components (`<ProtectedRoute>`, `<RoleRoute>`)
- Return-URL pattern: preserve the target URL across a forced `/login` redirect

### shadcn/ui and Tailwind
- Composing UI from Radix UI primitives wrapped by shadcn: `Dialog`, `Form`, `Input`, `Select`, `Button`, `Badge`
- Tailwind CSS v4 utility-first styling; dark mode via CSS variables

### Error handling
- `ProblemDetail` (RFC 7807) and `ApiResponse` envelope; tolerant parsing when body is absent
- `AppError` taxonomy: eight kinds covering all HTTP failure modes
- Handling `409` (optimistic-lock conflict on product update) and `422` (domain rule violation)
- Three explicit page states: loading, error (with retry), empty / data

### Pagination and filtering
- 0-based `page` parameter aligned with the backend
- `usePagination` hook: encapsulates page, size and sort state; resets page on filter change
- Debouncing a text filter with `useEffect` + `setTimeout`

### RBAC UI primitives
- Reading roles and permissions from JWT claims (not from `/auth/me`)
- `<HasRole>` / `<HasPermission>` conditional render components
- `useHasRole` / `useHasPermission` hooks for imperative checks

### Cart and multi-step flows
- Cart API: add item, update quantity, remove item, clear, then checkout
- Managing a two-step dialog: cart step + confirm / checkout step
- Showing a client-side `total` preview while the server's `total_amount` is authoritative

### Testing
- MSW for intercepting all HTTP at the network layer (no real backend required)
- `renderHook` from RTL with a `QueryClient` wrapper for testing hooks
- Vitest unit tests for pure functions (error mapper, JWT decoder, auth store actions)
- RTL + `userEvent` for component interaction tests

### Tooling and deployment
- Vite 6: `vite.config.ts` proxy for `/api/v1` in development
- Docker multi-stage build (Node + nginx), `docker-compose.yml`
- GitHub Actions CI: install, lint, test, build on every push and PR

---

## How to follow this tutorial

1. Start the backend (`spring-boot-tutorial`). It uses port **8080** by default:
   ```bash
   cd spring-boot-tutorial
   docker-compose up          # or: mvn spring-boot:run -Dspring-boot.run.profiles=dev
   ```
   Open the Swagger UI at `http://localhost:8080/swagger-ui.html` to explore the endpoints.

2. Clone this repository and check out `develop`:
   ```bash
   git clone https://github.com/EdgarEldy/react-tutorial.git
   cd react-tutorial
   git checkout develop
   npm install
   ```

3. `vite.config.ts` already proxies `/api/v1` to `http://localhost:8080`. No changes needed.

4. Follow the branches in order: `feature/core-architecture` -> `feature/auth` -> `feature/rbac`
   -> `feature/categories` -> `feature/products` -> `feature/customers` -> `feature/orders`.

5. Run the app against the backend:
   ```bash
   npm run dev      # Vite dev server with proxy, http://localhost:5173
   ```

6. Quality gates before every merge:
   ```bash
   npm run lint
   npm test
   npm run build
   ```

---

## Git commit convention

`<type>(<scope>): <short summary>` -- Conventional Commits.

### Rules (non-negotiable)

- **One concern per commit** -- a file and its test can share a commit.
- **One dependency per commit** -- each `npm install <pkg>` is its own commit; body explains
  what the package does and why it was chosen.
- **Body is required** -- 2 to 3 paragraphs explaining WHY (constraint, decision, tradeoff).
- **No AI attribution** -- no "Co-Authored-By: Claude", no "Generated with Claude Code".
- **No em dashes** anywhere in commit messages.
- **English only** in commit subject and body.
- **Commit immediately** after each file is done -- do not batch.

Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `style`.

Scopes: `auth`, `layout`, `shared`, `app`, `config`, `deps`, `contract`, `http`,
or feature name (`categories`, `products`, `customers`, `orders`, `users`, `roles`, `permissions`).

### PowerShell commit syntax

```powershell
git add <single-file>
git commit -m "feat(scope): summary

Body paragraph one explaining why this was needed.

Body paragraph two explaining the technical decision made."
```

---

## Agents and phases

### Agents (`.claude/agents/`)

| Agent | Role |
|---|---|
| `react-expert` | Implements a branch step by step from README + contract |
| `qa-engineer` | Writes and validates the test suite for any branch |
| `reviewer` | Reviews changed files for conformity with README and contract |

### Phases (`.claude/skills/`)

Each phase skill orchestrates the three agents in sequence:
`react-expert` (implement) -> `qa-engineer` (test) -> `reviewer` (review).

| Command | Branch |
|---|---|
| `/phase-01-core-architecture` | `feature/core-architecture` |
| `/phase-02-auth` | `feature/auth` |
| `/phase-03-rbac` | `feature/rbac` |
| `/phase-04-categories` | `feature/categories` |
| `/phase-05-products` | `feature/products` |
| `/phase-06-customers` | `feature/customers` |
| `/phase-07-orders` | `feature/orders` |

### Autonomy rule

When information is missing or a choice is not covered by this README, take the most reasonable
decision, log it in `.claude/decisions.md` (context, choice, reason), and continue. Never stop to ask.
