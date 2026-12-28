# Branch `feature/customers`

[⬅ products](09-products.md) · [Table of contents](01-overview.md) · [orders ➡](11-orders.md)

**Goal**: data reserved for signed-in users, with search and related queries.

**Depends on**: `feature/core-architecture`.

## Screens

| Route | Content | Access |
|---|---|---|
| `/customers` | Name search, table, 10 per page | Signed in |
| `/customers/:id` | Contact details, lifetime total, ordered products, paginated history | Signed in |

Creating, editing and deleting require the `ADMIN` role. Every call uses `api`.

## The two queries of the detail page

| Query | Endpoint | Provides |
|---|---|---|
| Record | `GET /customers/{id}` | Contact details, `total`, `products` (one line per order) |
| History | `GET /customers/{id}/orders` | Paginated orders with status and amount |

They are independent: a failing history does not hide the record.

## Search

`search` is sent 300 ms after the last keystroke, then the list returns to page 0. An empty search is not
sent.

## Files

```text
features/customers/
├── api/       customers.service.ts, useCustomers.ts, useCustomerMutations.ts
├── dialogs/   CustomerFormDialog.tsx
├── pages/     CustomersPage.tsx, CustomerDetailPage.tsx
└── types/     index.ts
```

## Validation

| Field | Rule |
|---|---|
| `first_name`, `last_name`, `address` | Required |
| `email` | Email format; uniqueness is checked by the backend |
| `telephone` | `^\+?[0-9()\-\s]{7,20}$` |

## Errors

Field errors are placed on their fields, and the backend message also shows at the bottom of the dialog.
A refused deletion is reported under the row.

## Tests

Service, hooks, mutations, pages and dialog.
