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

## Code excerpt: nested cache keys

```ts
detail: (id: number) => ['customers', 'detail', id] as const,
orders: (id: number, params) => ['customers', 'detail', id, 'orders', params] as const,
```

The history is filed under the customer: invalidating the detail also invalidates their orders.

## Code excerpt: only assign known fields

```ts
if (field in customerSchema.shape) {
  form.setError(field as keyof CustomerFormValues, { message })
}
```

## What you learn

- Two independent queries on one page, each with its own states.
- Validating a format with a regular expression.
- The difference between a protected route (read) and a reserved button (write).

## Try it

1. Create a customer with telephone `abc`: the form refuses it.
2. Create two customers with the same email: the backend message appears.
3. Open a customer with no order: two empty states appear.

## Tests

| Test file | Cases |
|---|---|
| `customers.service.test.ts` | 9 |
| `useCustomerMutations.test.tsx` | 4 |
| `useCustomers.test.tsx` | 7 |
| `CustomerFormDialog.test.tsx` | 8 |
| `CustomerDetailPage.test.tsx` | 9 |
| `CustomersPage.test.tsx` | 7 |
