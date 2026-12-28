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
