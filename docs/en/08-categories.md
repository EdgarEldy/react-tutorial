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

## Code excerpt: one dialog, two modes

```ts
const isEditMode = category !== null

useEffect(() => {
  form.reset({ category_name: category?.category_name ?? '' })
}, [category, form])
```

`form.reset` reloads the form whenever the selected category changes.

## What you learn

- The difference between `null` (create), an object (edit) and `undefined` (dialog closed) in the page.
- The `enabled` option, to skip a request with an invalid id.
- Invalidating the `['categories']` root key.

## Try it

1. As an administrator, create "Books": the list updates without reloading.
2. Try a name made of spaces only: validation refuses it.
3. Delete a category that has products: a toast shows the refusal.
4. Open `/categories/abc`: the "Category not found" page appears.

## Tests

| Test file | Cases |
|---|---|
| `categories.service.test.ts` | 8 |
| `useCategories.test.tsx` | 5 |
| `useCategoryMutations.test.tsx` | 5 |
| `CategoryFormDialog.test.tsx` | 7 |
| `CategoriesPage.test.tsx` | 7 |
| `CategoryDetailPage.test.tsx` | 7 |
