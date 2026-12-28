# Branch `feature/categories`

[⬅ rbac](07-rbac.md) · [Table of contents](01-overview.md) · [products ➡](09-products.md)

**Goal**: the first complete business feature. It is the model for the next ones.

**Depends on**: `feature/core-architecture`.

## Screens

| Route | Content | Access |
|---|---|---|
| `/categories` | Name, product count, creation date, 10 per page | Public |
| `/categories/:id` | Details and a table of the category's products | Public |

## Operations

| Operation | Endpoint | Access |
|---|---|---|
| List | `GET /categories` | Public |
| Read | `GET /categories/{id}` | Public |
| Create | `POST /categories` | `ADMIN` |
| Update | `PUT /categories/{id}` | `ADMIN` |
| Delete | `DELETE /categories/{id}` | `ADMIN` |

## How it behaves

- The list endpoint returns an empty `products` array; it is only filled in the detail. The list's "Products" column depends on it.
- A single dialog, `CategoryFormDialog`, creates and edits: its `category` prop is `null` when creating.
- A refused deletion (422, the category has products) shows the message in a toast; the row stays.
- A non-numeric id in the URL shows "Category not found" without calling the API.
- `useAllCategories` (up to 1000 items, 5 minute cache) is reused by products and the dashboard.

## Files

```text
features/categories/
├── api/       categories.service.ts, useCategories.ts, useCategoryMutations.ts
├── dialogs/   CategoryFormDialog.tsx
├── pages/     CategoriesPage.tsx, CategoryDetailPage.tsx
└── types/     index.ts
```

## Validation

`category_name`: required, surrounding spaces are trimmed.

## Ideas introduced

`useQuery` with a cache key, `enabled`, `useMutation` with invalidation, the three page states and
conditional rendering with `<HasRole>`.

## Tests

Service, hooks, mutations, both pages and the dialog.
