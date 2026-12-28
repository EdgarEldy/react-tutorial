# Known limitations

[⬅ Testing and deployment](13-testing-and-deployment.md) · [Table of contents](01-overview.md)

The gaps that remain between the intent and the code. They make good exercises.

## To confirm with the backend

| Topic | Finding |
|---|---|
| Profile editing | The page uses `PUT /users/{id}`, `ADMIN` only in the API contract: a regular user would get a 403, which is now shown |
| Order filters | `customerId` and `productId` are in the specification but not in the contract: the backend may ignore them |
| Creating an order | The contract allows any signed-in user, the interface reserves it to `ADMIN` |
| Order with several items | Editing is disabled, since the fate of the other lines is unknown |

## Choices to be aware of

- The refresh token is not used: once expired, you sign in again.
- The token is stored in `localStorage`, readable by any script on the page.
- "Recent order value" covers only the 5 latest orders, and the counters load more data than needed.
- The sidebar shows "Customers" and "Orders" to visitors, who are then sent to the login page.
- `<HasPermission>` is ready but no screen uses it: access relies on the role.

## Technical debt

- `npm audit` reports advisories on `axios` and on development tools.
- `@radix-ui/react-tooltip` is declared but unused.
- Some pages import `react-router`, present only as a dependency of `react-router-dom`.
- The `Dockerfile` uses Node 20, older than the test tooling requires.
- Order related types are declared in both `customers` and `orders`.
