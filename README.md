<div align="center">

# Next Template Fullstack

**Production-ready Next.js starter with TypeScript, Tailwind CSS, and modern
testing**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node-24+-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![pnpm](https://img.shields.io/badge/pnpm-11+-F69220?logo=pnpm&logoColor=white)](https://pnpm.io)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)

Part of the [@teo-garcia/stack](https://github.com/teo-garcia/stack) ecosystem

</div>

---

## Features

| Category         | Technologies                             |
| ---------------- | ---------------------------------------- |
| **Framework**    | Next.js 16 with App Router and Turbopack |
| **UI**           | React 19, Tailwind CSS 4, Lucide Icons   |
| **Data**         | TanStack Query for server state          |
| **Type Safety**  | TypeScript with strict mode              |
| **Testing**      | Vitest, Testing Library, Playwright, MSW |
| **Code Quality** | ESLint, Prettier, Husky, lint-staged     |

---

## Requirements

- Node.js 24+
- pnpm 11+

---

## Quick Start

```bash
pnpm install
cp .env.example .env
pnpm dev
```

The app starts on `http://localhost:3000`.

### Development with Docker Compose

Run `docker compose up --build` to start just the app. The home page and
`/api/health` work without a backend.

Use `APP_PORT=3100 docker compose up --build` to open the app at
`http://localhost:3100`. Compose uses `APP_PORT`, then `PORT`, then 3000. The
container listens on 3000. With a numeric host port, `NEXT_PUBLIC_URL` defaults
to `http://localhost:<port>`. To bind to loopback, set the matching public URL
explicitly.

```bash
APP_PORT=127.0.0.1:3100 NEXT_PUBLIC_URL=http://127.0.0.1:3100 docker compose up --build
```

For API forwarding, set `API_BASE_URL` to an address reachable from the
container. For example, use `http://host.docker.internal:3001` for a host
backend on Docker Desktop. Inside the container, `localhost` points to the app
itself. Run `docker compose up` again after changing these settings.

**Upgrading an older copy?** If the old PostgreSQL and Redis services are still
running and unused, run `docker compose down` with the old file before
upgrading. This keeps the named volumes. To use the `PORT` fallback, comment out
the old `APP_PORT` default in `.env`. For an automatic public URL with a numeric
port, comment out the old `NEXT_PUBLIC_URL` default.

---

Run `make help` to list the available shortcuts for the pnpm scripts.

---

## Scripts

| Command             | Description                             |
| ------------------- | --------------------------------------- |
| `pnpm dev`          | Start development server with Turbopack |
| `pnpm build`        | Create production build                 |
| `pnpm start`        | Run production server                   |
| `pnpm test`         | Run unit tests                          |
| `pnpm test:browser` | Run browser tests                       |
| `pnpm test:e2e`     | Run Playwright E2E tests                |
| `pnpm coverage`     | Run tests with coverage                 |
| `pnpm check`        | Run lint, typecheck, format, and tests  |
| `pnpm lint:es`      | Lint and fix with ESLint                |
| `pnpm lint:ts`      | TypeScript type checking                |
| `pnpm format`       | Format with Prettier                    |

---

## Project Structure

| Path              | Purpose                     |
| ----------------- | --------------------------- |
| `app/`            | Next.js App Router pages    |
| `app/components/` | Shared UI components        |
| `app/lib/`        | Configuration and utilities |
| `public/`         | Static assets               |
| `e2e/`            | Playwright E2E tests        |

---

## Connecting a Backend

Any backend template that serves `/api/v1/tasks` can be used (Nest, Spring, Gin,
FastAPI, ...). Set the server-only `API_BASE_URL` and the browser keeps calling
same-origin `/api/v1/*`:

```bash
# in the backend: run it on another port (Nest, Spring and Gin default to 3000)
PORT=3001 pnpm start        # or the backend's equivalent

# in this app
API_BASE_URL=http://localhost:3001 pnpm dev
```

`app/api/v1/[...path]/route.ts` forwards the method, query, body,
`content-type`, `accept` and `x-request-id` to `API_BASE_URL` at runtime (not a
build-time rewrite), never forwards cookies, and only targets `API_BASE_URL`. It
answers with the standard error envelope: `503` when `API_BASE_URL` is unset,
`502` when the backend is unreachable or redirects, `504` after a 10 s timeout.
The client in `app/lib/api/client.ts` unwraps the success envelope and throws
`ApiError` (status, message, request id and `errors`, a map of field name to
list of messages, as a 422 sends it); `useTasks` and `useCreateTask` in
`app/lib/hooks/use-tasks.ts` wrap it with TanStack Query. There is no
authentication.

`x-forwarded-for` is passed through as received. Behind a reverse proxy that
appends the client address, set `TRUST_PROXY_HOPS=1` in the backend so rate
limits follow each client; otherwise the backend sees every user as this server.

The API types in `app/lib/api/schema.d.ts` are generated from the backend's
OpenAPI document and are never edited by hand. `app/lib/api/types.ts` reads them
by path, so they work with any backend. After the API changes, regenerate them
with the backend running (or from a saved file) and commit the result:

```bash
API_BASE_URL=http://localhost:3001 pnpm api:types
API_SPEC=./openapi.json pnpm api:types
```

---

## Route States

Next.js App Router conventions own route-state wiring:

| File                                     | Purpose                         |
| ---------------------------------------- | ------------------------------- |
| `app/loading.tsx`                        | Route loading fallback          |
| `app/error.tsx`                          | Segment-level error boundary    |
| `app/global-error.tsx`                   | Root application error boundary |
| `app/not-found.tsx`                      | Unmatched route UI              |
| `app/components/route-state/route-state` | Shared local state UI           |

---

## Security Headers

`next.config.ts` applies the default security headers to every route: Content
Security Policy, Cross-Origin-Opener-Policy, Permissions-Policy,
Referrer-Policy, X-Content-Type-Options, and X-Frame-Options.

HSTS is intentionally deployment-owned because TLS termination and domain
preload policy belong to the hosting layer.

---

## Telemetry

`GET /api/metrics` exposes Prometheus metrics by default; set
`METRICS_ENABLED=false` to disable it. Responses carry an `x-request-id` header,
and production requests are logged as JSON. Server instrumentation wraps Node’s
HTTP request event to observe final response statuses, including aborted
requests. The server passes the same validated or generated ID to the API proxy.
In development, request lines use the route pattern and omit query strings.
Search both servers for the ID to follow a proxied request.

Set `OTEL_ENABLED=true` to export traces over OTLP/HTTP. `OTEL_SERVICE_NAME`
defaults to `next-template-fullstack`; `OTEL_EXPORTER_OTLP_ENDPOINT` configures
the collector base URL (for example, `http://localhost:4318`).

---

## Shared Configs

| Package                              | Role                |
| ------------------------------------ | ------------------- |
| `@teo-garcia/eslint-config-shared`   | ESLint rules        |
| `@teo-garcia/prettier-config-shared` | Prettier formatting |
| `@teo-garcia/tsconfig-shared`        | TypeScript settings |
| `@teo-garcia/vitest-config-shared`   | Test configuration  |

---

## Related Templates

| Template                          | Description                 |
| --------------------------------- | --------------------------- |
| `react-router-template-fullstack` | React Router full-stack app |
| `nest-template-monolith`          | NestJS backend              |
| `fastapi-template-monolith`       | FastAPI backend             |

---

## License

MIT

---

<div align="center">
  <sub>Built by <a href="https://github.com/teo-garcia">teo-garcia</a></sub>
</div>
