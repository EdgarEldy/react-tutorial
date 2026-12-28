# Branch `feature/products`

[⬅ categories](08-categories.md) · [Table of contents](01-overview.md) · [customers ➡](10-customers.md)

**Goal**: a list filtered on the server, and handling an edit conflict.

**Depends on**: `feature/categories`.

## Screens

| Route | Content | Access |
|---|---|---|
| `/products` | Table with filters and pagination | Public |
| `/products/:id` | Main image, price, status, description, gallery | Public |

Creating, editing and deleting require the `ADMIN` role.

## Filters

| Filter | Parameter | Behaviour |
|---|---|---|
| Name | `productName` | Sent 300 ms after the last keystroke (debounce) |
| Category | `categoryId` | Select list, "All categories" by default |
| Minimum price | `minPrice` | Sent on every change |
| Maximum price | `maxPrice` | Sent on every change |

Any filter change returns to the first page. Empty values (and a price of 0) are not sent.

## The 409 conflict

If someone else changed the product in the meantime:

1. the dialog stays open with a message;
2. a **Reload** button fetches the latest version;
3. the form is reset with those values and can be saved again.

## Files

```text
features/products/
├── api/       products.service.ts, useProducts.ts, useProductMutations.ts
├── dialogs/   ProductFormDialog.tsx
├── pages/     ProductsPage.tsx, ProductDetailPage.tsx
└── types/     index.ts
```

## Validation

| Field | Rule |
|---|---|
| `product_name` | Required |
| `unit_price` | Number greater than 0 |
| `category_id` | Required |
| `description` | Optional, not sent when empty |

## Notes

- Images are sorted: primary first, then by `display_order`. Uploading is not supported.
- Prices are displayed with `formatMoney`.
- The category name comes from the product response (`category_name`), with no extra request.

## Code excerpt: delaying the search

```ts
useEffect(() => {
  const timer = window.setTimeout(() => {
    setProductName(searchInput.trim() || undefined)
    resetPage()
  }, 300)
  return () => window.clearTimeout(timer)  // cancelled if you keep typing
}, [searchInput, resetPage])
```

## Code excerpt: not sending empty filters

```ts
if (params.categoryId) query.categoryId = params.categoryId
if (params.productName?.trim()) query.productName = params.productName.trim()
if (params.minPrice) query.minPrice = params.minPrice
```

## What you learn

- Server-side filtering: filters are part of the cache key.
- Two values for one field: what is typed (`searchInput`) and the applied search (`productName`).
- Optimistic concurrency and the 409 response.

## Try it

1. Type a name quickly: a single request leaves after the pause (Network tab).
2. Combine category and price, then go back to "All categories".
3. Edit the same product in two tabs: the second save should offer **Reload** if the backend detects the conflict.

## Tests

| Test file | Cases |
|---|---|
| `products.service.test.ts` | 8 |
| `useProductMutations.test.tsx` | 4 |
| `useProducts.test.tsx` | 5 |
| `ProductFormDialog.test.tsx` | 6 |
| `ProductDetailPage.test.tsx` | 7 |
| `ProductsPage.test.tsx` | 8 |
