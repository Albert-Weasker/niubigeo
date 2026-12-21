# Contributing to NiubiGEO

## Local Development

Requires Node.js 20+.

```bash
npm ci
npm run dev        # Vite dev server for the static web workbench (port 8787)
npm run typecheck  # TypeScript checks for SDK, CLI, and Web
npm test           # Vitest unit tests (SDK + CLI)
npm run build      # Compile SDK/CLI (dist/sdk, dist/cli) + static SPA (dist/web)
npm run test:e2e   # Playwright end-to-end tests against built static workbench
```

## Boundaries

- Keep `src/sdk/` and `src/cli/` strictly zero-dependency (standard `fetch`, Web Streams, and Node.js built-ins only).
- Do not introduce local server databases, backend API proxies, or third-party model keys into `main`.
- Keep all browser request headers within the CORS allowlist of `https://api.niubigeo.ai` (`Authorization`, `Content-Type`, `Accept`, `Accept-Language`, `Idempotency-Key`, `X-Request-Id`).
- All three web locales (`en`, `zh-CN`, `pt-BR`) must remain complete when adding UI keys.
