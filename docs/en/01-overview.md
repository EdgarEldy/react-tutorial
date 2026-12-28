# Overview

[⬅ Setup](00-setup.md) · [Architecture ➡](02-architecture.md)

## The project in a few words

**React Tutorial** is a React 19 application built one branch at a time. It consumes a Spring Boot REST API
secured with JWT and forms a small shop back office, **ShopAdmin**: catalogue, customers, orders and access
management.

It is not only an app to run. It is a **path**: each branch adds one feature and a few ideas on top of the
previous ones.

## Who this is for

It assumes you know:

- modern JavaScript (modules, `async` / `await`, destructuring);
- React basics (components, props, `useState`, `useEffect`);
- HTTP basics (methods, status codes, JSON);
- everyday Git commands.

TypeScript helps, but can be learnt along the way.

## Table of contents

| No. | Document | Content |
|---|---|---|
| 00 | [Setup](00-setup.md) | Install, first run, troubleshooting |
| 01 | Overview (this page) | Purpose, users, path, vocabulary |
| 02 | [Architecture](02-architecture.md) | Code organisation and data flow |
| 03 | [Conventions](03-conventions.md) | Code and commit rules |
| 04 | [Dependencies](04-dependencies.md) | Every library and its role |
| 05 | [`feature/core-architecture`](05-core-architecture.md) | Technical foundation |
| 06 | [`feature/auth`](06-auth.md) | Authentication and profile |
| 07 | [`feature/rbac`](07-rbac.md) | Users, roles, permissions |
| 08 | [`feature/categories`](08-categories.md) | Categories |
| 09 | [`feature/products`](09-products.md) | Products and filters |
| 10 | [`feature/customers`](10-customers.md) | Customers |
| 11 | [`feature/orders`](11-orders.md) | Cart and orders |
| 12 | [Dashboard](12-dashboard.md) | Home page |
| 13 | [Testing and deployment](13-testing-and-deployment.md) | Vitest, MSW, CI, Docker |
| 14 | [Known limitations](14-known-limitations.md) | Gaps between intent and code |

**Where to start?**

| You want to… | Read |
|---|---|
| Run the app | 00 |
| Understand the code | 02, then 05 |
| Follow the tutorial | 00, 02, 03, then 05 to 11 in order |
| Contribute | 03 and 14 |

## Users

| Profile | Can do |
|---|---|
| Visitor (signed out) | Browse categories and products, create an account |
| Signed-in user | Also: dashboard, customers, orders, profile |
| Administrator (`ADMIN`) | Also: create, edit, delete, manage users, roles and permissions |

## Screens

| Route | Screen | Access |
|---|---|---|
| `/login`, `/register`, `/activate-account` | Sign in and registration | Public |
| `/forgot-password`, `/reset-password` | Forgotten password | Public |
| `/categories`, `/categories/:id` | Categories | Public |
| `/products`, `/products/:id` | Products | Public |
| `/` | Dashboard | Signed in |
| `/profile` | My profile | Signed in |
| `/customers`, `/customers/:id` | Customers | Signed in |
| `/orders`, `/orders/:id` | Orders | Signed in |
| `/users`, `/roles`, `/permissions` | Administration | `ADMIN` |

## Domain model

```mermaid
flowchart LR
  Category -- contains --> Product
  Product -- has --> Image
  User -- fills --> Cart
  Cart -- "checked out, becomes" --> Order
  Order -- concerns --> Customer
  Order -- contains --> Lines[Order lines]
  User -- has --> Role -- grants --> Permission
```

This is the interface's point of view, based on the [API contract](../../contracts/API_CONTRACT.md).

## Learning path

```mermaid
flowchart LR
  core[core-architecture] --> auth --> rbac
  core --> categories --> products
  core --> customers
  products --> orders
  customers --> orders
```

| Branch | What you build | What you learn |
|---|---|---|
| `core-architecture` | The foundation | Axios and interceptors, errors, routing, layout |
| `auth` | Accounts and session | JWT, Zustand, React Hook Form, Zod |
| `rbac` | Access administration | Rights, checkboxes, sending a diff |
| `categories` | First CRUD | `useQuery`, `useMutation`, cache keys |
| `products` | Catalogue | Server filters, debounce, 409 conflict |
| `customers` | Customer records | Related queries, search |
| `orders` | Cart and orders | Multi-step flow, statuses |

Each `feature/*` branch is merged into `develop`, then a single pull request leads from `develop` to
`master`. No branch is deleted.

```bash
git checkout feature/categories                    # see the project at that step
git log --merges --first-parent develop --oneline  # list the merges
git diff <merge-commit>^1 <merge-commit> --stat    # what a merge brought in
```

## Vocabulary

| Term | Meaning |
|---|---|
| SPA | An app on a single HTML page, updated without reloading |
| REST API | HTTP interface exposing resources (`/products`, `/orders`…) |
| JWT | Signed token that identifies the user and carries their rights |
| RBAC | Role-based access control |
| CRUD | Create, read, update, delete |
| Hook | A React function starting with `use` that reuses logic |
| Cache | Local copy of server data, managed by TanStack Query |
| Invalidation | Marking data stale so it is fetched again |
| Mutation | An operation that changes data on the server |
| Debounce | Waiting until typing stops before acting |

## References

- [`contracts/API_CONTRACT.md`](../../contracts/API_CONTRACT.md): the only source of truth for the API. Backend code is never read.
- [`README.md`](../../README.md): the specification and the tasks of each branch.
- ShopAdmin mockup: the visual reference (indigo sidebar, tables, kebab menus, light and dark themes).
