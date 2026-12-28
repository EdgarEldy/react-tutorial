# Setup

[⬅ Table of contents](01-overview.md) · [Overview ➡](01-overview.md)

How to install the project, run it and check that it works.

## Prerequisites

| Tool | Version | Why |
|---|---|---|
| Node.js | 24 recommended, at least 22.22.2 | Vite, Vitest, jsdom, ESLint and MSW need a recent release |
| npm | shipped with Node.js | Dependencies and scripts |
| Git | recent | Clone the repository and browse branches |
| [`spring-boot-tutorial`](https://github.com/EdgarEldy/spring-boot-tutorial) backend | running on `http://localhost:8080` | The app has no data of its own: everything comes from the API |
| Docker (optional) | recent | Run the production build behind nginx |

## Installation

```bash
git clone https://github.com/EdgarEldy/react-tutorial.git
cd react-tutorial
git checkout develop
npm install
```

## Start the backend

In the `spring-boot-tutorial` repository:

```bash
docker-compose up
# or: mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

Swagger UI is available at `http://localhost:8080/swagger-ui.html`.

## Start the frontend

```bash
npm run dev
```

The app listens on `http://localhost:5173`.

### The development proxy

The browser calls `/api/v1/...` on the Vite server, which forwards the request to `http://localhost:8080`.
There is no CORS issue and no server address in the code. See [`vite.config.ts`](../../vite.config.ts).

## Environment variables

| Variable | Default | Role |
|---|---|---|
| `VITE_API_BASE_URL` | `/api/v1` | Prefix of every HTTP request (see `src/lib/axios.ts`) |

No `.env` file is needed in development.

## Scripts

| Command | Effect |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run lint` | ESLint static analysis |
| `npm test` | Run all tests once |
| `npm run test:watch` | Re-run tests on change |
| `npm run test:coverage` | Tests with a coverage report |
| `npm run build` | Type check (`tsc -b`) then production build |
| `npm run preview` | Serve the build locally |

## Check the installation

```bash
npm run lint
npm test
npm run build
```

> Depending on the branch you check out, some tests may fail: see [known limitations](14-known-limitations.md).

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| "Unable to connect", or 502 / 500 on lists | The backend is not running | Start it on port 8080 |
| Port 5173 is busy | Another Vite server is running | Stop it, or use the port Vite offers |
| `EBADENGINE` during install | Node.js is too old | Use Node.js 24 |
| Sent straight back to the login page | Token expired or rejected | Sign in again |
