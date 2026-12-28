# Known limitations

[⬅ Testing and deployment](13-testing-and-deployment.md) · [Table of contents](01-overview.md)

Gaps found between the intent and the current code. They make good exercises.

## Behaviour to fix

| Topic | Finding | Direction |
|---|---|---|
| Reloading a protected page | The session is restored only after the first render: `ProtectedRoute` sends you to `/login` although the token is valid (observed in the browser) | Initialise the store from `localStorage` before the first render |
| Profile after a reload | `app/index.tsx` restores the token without calling `GET /auth/me`. `currentUser` stays empty: after reloading a public page and then navigating, `/profile` shows "Loading profile..." forever, the top bar has no name, and an administrator is no longer protected from acting on their own row | Call `getCurrentUser` after `setToken`, as commit `6052ee0` of `feature/auth` did; it is missing from the current code |
| Cache settings | `setDefaultOptions` in `app/index.tsx` **replaces** all options: the 60 s `staleTime` and `retry: 1` from `queryClient.ts` are lost | Keep all options in `queryClient.ts` |
| Errors on account forms | Login, registration, activation and reset define their own `onError`, which replaces the global toast: a network or server failure shows nothing | Handle `SERVER` and `NETWORK` in those pages |
| Profile editing | The page uses `PUT /users/{id}`, listed as `ADMIN` only in the specification: a regular user may get a 403 | Confirm with the backend |

## Choices to be aware of

- The refresh token is not used: once expired, you sign in again.
- The token is stored in `localStorage`, readable by any script on the page.
- "Recent order value" covers only 5 orders, with no explicit sort, and the counters load more data than needed.
- The sidebar shows "Customers" and "Orders" to visitors, who are then sent to the login page.
- `<HasPermission>` is ready but no screen uses it: access relies on the role.

## Technical debt

- `@radix-ui/react-tooltip` is declared but unused.
- Some pages import `react-router`, present only as a dependency of `react-router-dom`.
- The `Dockerfile` uses Node 20, older than the test tooling requires.
- Order related types are declared in both `customers` and `orders`.

## Test status per branch

On `feature/docs`, as examined, 8 tests of the users, roles and permissions pages fail (516 pass): they do
not open the kebab menu before looking for the actions. The `develop` branch has commits that fix these
tests and move CI to Node.js 24.
