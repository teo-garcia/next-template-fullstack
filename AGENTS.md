# Next.js app

Started from
[`next-template-fullstack`](https://github.com/teo-garcia/next-template-fullstack).
Setup, commands, and settings are in the README.

## Done means

- `pnpm check` passes. The browser tests need Chromium once:
  `pnpm exec playwright install chromium`.
- `pnpm test:e2e` passes after a visual or routing change. It runs
  axe on the home and not-found pages in light and dark; add each new page to that
  list.

## Gotchas

- `schema.d.ts` is generated from a backend's API document. After the backend
  changes, run `pnpm api:types`; types in `types.ts` follow from it.
- The browser calls `/api/v1` on this app, which forwards it to `API_BASE_URL`.
  Cookies and authorization are deliberately not forwarded; decide that when the
  project adds login.
- A new external script, font, image, or API host must be added to
  `lib/security-headers.ts`, or the browser blocks it.
- Forwarding is a route handler, not a `next.config.ts` rewrite, because rewrites
  fix the address at build time.
- Server-only settings are read in `app/lib/env.ts`. Only `NEXT_PUBLIC_` values
  reach the browser.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
