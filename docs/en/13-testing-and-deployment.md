# Testing and deployment

[⬅ dashboard](12-dashboard.md) · [Table of contents](01-overview.md) · [Known limitations ➡](14-known-limitations.md)

## Test strategy

`*.test.ts(x)` files sit next to the code. No backend is needed: **MSW** intercepts requests.

| Level | Checks |
|---|---|
| Pure functions | `errorMapper`, `jwt` |
| Store | Every `auth.store` action |
| Services | Method, URL, parameters, body, unwrapping |
| Hooks | States and invalidation, with `renderHook` |
| Components | Loading, error, empty, validation, access |

Configuration is in `vite.config.ts` (`jsdom`, globals) and `src/test/setup.ts`.

## Anatomy of a test

MSW plays the backend. This excerpt checks that reading categories is public and that the envelope is
removed:

```ts
const server = setupServer()
beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

it('forwards pagination params and returns the unwrapped page', async () => {
  let authorization: string | null = null
  server.use(
    http.get('/api/v1/categories', ({ request }) => {
      authorization = request.headers.get('authorization')
      return HttpResponse.json(ok(categoriesPage()))
    }),
  )

  const result = await getCategories({ page: 1, size: 20 })

  expect(authorization).toBeNull()                       // no token sent
  expect(result.content[0].category_name).toBe('Electronics')
})
```

A shortened version of `categories.service.test.ts`, where `ok` and `categoriesPage` build the responses.

## Running part of the tests

```bash
npx vitest run src/features/orders          # one folder
npx vitest run -t "returns the unwrapped"   # by test name
npm run test:coverage                       # with coverage
```

## Continuous integration

[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) runs on every push and on pull requests to
`develop` and `master`:

`npm ci` → `npm run lint` → `npm test` → `npm run build`

On `develop` the workflow uses Node.js 24.

## Docker

The [`Dockerfile`](../../Dockerfile) has two stages:

1. a Node image builds the app;
2. a much smaller nginx image serves `dist/`.

[`nginx.conf`](../../nginx.conf) provides:

- the `try_files … /index.html` fallback, so reloading a route such as `/orders` works;
- the `/api/v1` proxy to `http://backend:8080`;
- a one-year cache for static files and a few security headers.

```bash
docker-compose up --build
```

The app is then at `http://localhost:3000`.

> The `backend` service in `docker-compose.yml` is a placeholder: the `spring-boot-tutorial:latest` image
> must be built or replaced first.
