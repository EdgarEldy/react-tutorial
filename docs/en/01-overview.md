# Overview

**React Tutorial** is a React 19 application built one branch at a time. It consumes a Spring Boot REST
API secured with JWT and forms a small shop back office: **ShopAdmin**.

The goal is teaching: each branch adds one feature and a limited number of new ideas.

## Table of contents

| No. | Document | Content |
|---|---|---|
| 00 | [Setup](00-setup.md) | Install, run, scripts |
| 01 | Overview (this page) | Purpose, features, path |
| 02 | [Architecture](02-architecture.md) | Code layout, data flow, state, errors |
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

## Features

| Area | What you can do | Read access | Write access |
|---|---|---|---|
| Account | Register, activate, sign in, reset password, manage profile | Public, then signed in | Signed-in user |
| Administration | Manage users, roles and permissions | `ADMIN` | `ADMIN` |
| Categories | List, detail with products, CRUD | Public | `ADMIN` |
| Products | Filtered list, detail with images, CRUD | Public | `ADMIN` |
| Customers | Search, detail, purchase history, CRUD | Signed in | `ADMIN` |
| Orders | Filtered list, detail, cart, status, CRUD | Signed in | `ADMIN` |
| Dashboard | Counters and recent orders | Signed in | n/a |

## Stack at a glance

React 19 · strict TypeScript · Vite · React Router 7 · TanStack Query 5 · Zustand · Axios ·
shadcn/ui (Radix UI) · Tailwind CSS 4 · React Hook Form · Zod · Vitest · Testing Library · MSW

Details are in [Dependencies](04-dependencies.md).

## Branch order

```mermaid
flowchart LR
  core[core-architecture] --> auth --> rbac
  core --> categories --> products
  core --> customers
  products --> orders
  customers --> orders
```

Each `feature/*` branch is merged into `develop`. A single pull request from `develop` to `master` closes
the tutorial. No branch is deleted, so every step can be read again.

To see what a merge brought in:

```bash
git log --merges --first-parent develop --oneline
git diff <merge-commit>^1 <merge-commit> --stat
```

## Project references

- **API contract**: [`contracts/API_CONTRACT.md`](../../contracts/API_CONTRACT.md), the only source of truth for types and endpoints. Backend source code is never read.
- **Specification**: [`README.md`](../../README.md), the task list branch by branch.
- **Mockup**: ShopAdmin, the shared visual reference (indigo sidebar, top bar, tables, kebab menus, light and dark themes).
