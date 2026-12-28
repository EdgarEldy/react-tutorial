# Setup

[⬅ Table of contents](01-overview.md) · [Architecture ➡](02-architecture.md)

Four steps: check the tools, install, start the backend, start the frontend.

## Prerequisites

| Tool | Version | Why |
|---|---|---|
| Node.js | 24 recommended, at least 22.22.2 | Vite, Vitest, jsdom, ESLint and MSW need a recent release |
| npm | shipped with Node.js | Dependencies and scripts |
| Git | recent | Clone the repository and browse branches |
| [`spring-boot-tutorial`](https://github.com/EdgarEldy/spring-boot-tutorial) backend | on `http://localhost:8080` | All data comes from the API |
| Docker (optional) | recent | Production build behind nginx |

Check your versions:

```bash
node --version
npm --version
git --version
```

## Step 1: install

```bash
git clone https://github.com/EdgarEldy/react-tutorial.git
cd react-tutorial
git checkout develop
npm install
```

## Step 2: start the backend

In the `spring-boot-tutorial` repository, either:

```bash
docker-compose up
```

```bash
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

**Check**: `http://localhost:8080/swagger-ui.html` shows the interactive API documentation.

## Step 3: start the frontend

```bash
npm run dev
```

**Check**: `http://localhost:5173/categories` shows the category list without signing in. An empty list is
normal on a fresh database.

### The development proxy

```mermaid
flowchart LR
  N[Browser] -- "localhost:5173/api/v1/..." --> V[Vite server] --> B["localhost:8080"]
```

So there is no CORS issue and no server address in the code. Configuration:
[`vite.config.ts`](../../vite.config.ts).

## Step 4: create an account

1. Open `/register` and fill in the form.
2. The backend emails a 6-digit code, so its mail sending must work.
3. Enter the email and code on `/activate-account`.
4. Sign in on `/login`.

Administration screens require the `ADMIN` role. How the first administrator is assigned depends on the
backend: see the `spring-boot-tutorial` documentation.

## Environment variables

| Variable | Default | Role |
|---|---|---|
| `VITE_API_BASE_URL` | `/api/v1` | Prefix of every request (`src/lib/axios.ts`) |

No `.env` file is needed in development. For a personal value, create `.env.local`, which Git ignores.

## Scripts

| Command | Effect |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run lint` | ESLint static analysis |
| `npm test` | All tests, once |
| `npm run test:watch` | Tests re-run on change |
| `npm run test:coverage` | Tests with a coverage report |
| `npm run build` | Type check then build into `dist/` |
| `npm run preview` | Serve the build |

To test a single feature:

```bash
npx vitest run src/features/categories
```

Tests do not need the backend: MSW simulates the requests.

## Check everything

```bash
npm run lint
npm test
npm run build
```

> Depending on the branch you check out, some tests may fail: see [known limitations](14-known-limitations.md).

## With Docker

```bash
docker-compose up --build
```

nginx serves the app at `http://localhost:3000`. The `spring-boot-tutorial:latest` image declared in
`docker-compose.yml` must exist first.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Errors on lists (500, 502 or "Unable to connect") | Backend stopped | Start it on port 8080 |
| Port 5173 busy | Another Vite server is running | Stop it, or use the offered port |
| `EBADENGINE` during install | Node.js too old | Use Node.js 24 |
| Back to `/login` after a reload | Known session restore defect | Sign in again; see [known limitations](14-known-limitations.md) |
| Back to `/login` while using the app | Token expired or rejected | Sign in again |
| No activation email | Mail not configured on the backend | Check the backend configuration |
| No "Admin" menu | The account lacks the `ADMIN` role | Assign the role, then sign in again |
