# Dashboard

[⬅ orders](11-orders.md) · [Table of contents](01-overview.md) · [Testing and deployment ➡](13-testing-and-deployment.md)

The `/` route shows the ShopAdmin dashboard. It arrived with the `feature/docs` branch, replacing a
temporary redirect to the categories page. It requires a session.

## Content

| Card | Value | Source |
|---|---|---|
| Categories | Number of categories | `useAllCategories` |
| Products | `totalElements` | `useProducts` |
| Customers | `totalElements` | `useCustomers` |
| Recent order value | Sum of `total_amount` over the 5 orders shown | `useOrders` |

Below the cards, **Recent orders** lists those 5 orders with a link to each.

## What it shows about React Query

The page combines four queries: a single spinner while any of them is working, and a single error banner
whose button retries them all.

It has no service or types of its own: it reuses those of other features.

## Code excerpt

```ts
const totalRevenue = recentOrders.reduce((sum, order) => sum + order.total_amount, 0)
```

This is not total revenue: only the 5 orders received are added up. A real global indicator should be
computed by the backend.

## Try it

1. Open `/` after signing in and click each card: it leads to the matching list.
2. Stop the backend, restart it, then reload the data with **Try again**.

## File

`src/features/dashboard/pages/DashboardPage.tsx`
