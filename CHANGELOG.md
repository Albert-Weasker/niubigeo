# Changelog

## NiubiGEO v1.1.1 - 2026-12-28

- **Security (CSV Formula Injection):** Neutralized spreadsheet formula prefixes (`=`, `+`, `-`, `@`, leading whitespace/tab/CR) via shared `escapeCsvCell` in `exportReportCsv` and `niubigeo leads pool --csv` (#273).
- **GitHub Marketplace Action (`Albert-Weasker/niubigeo@v1`):** Shortened `action.yml` description to meet GitHub Marketplace's 125-character metadata limit and passed all composite action inputs through environment variables instead of raw bash interpolation.

## NiubiGEO v1.1.0 - 2026-12-26

- Added **Find Your Customers (Lead Finder & 1v1 Outreach)** across the TypeScript SDK (`20` `/v1/leads/*` endpoints + isomorphic binary `.xlsx` / `.csv` download via `HttpTransport.requestBytes`), native CLI (`niubigeo leads` / `niubigeo customers` with `find`, `order`, `unlock`, `export`, `pool`, `drafts`, `campaigns`, `channels`), and `SKILL.md`.
- Added the 1:1 **Find Customers** view (`#/leads`) in the zero-backend static web workbench with trilingual locales (`en` / `zh-CN` / `pt-BR`), zero-key interactive showcase preview, hard-redacted preview card with tier & inventory-bounded unlock, authenticated `.xlsx` / `.csv` export, unlocked Lead Pool with 1v1 draft generation & outreach commissioning, Outreach Campaigns Review Studio, and Sender Channels (Managed Reply-To OTP & Custom Subdomain DNS verification).
- Updated `README.md` and `README.zh-CN.md` with prominent Find Your Customers workflows, SDK snippets, comparison matrix updates, and high-res workbench screenshot.

## NiubiGEO v1.0.0 - 2026-12-21

- Rebuilt NiubiGEO as a standalone single-file native CLI (`darwin-arm64`, `darwin-x64`, `linux-x64`, `linux-arm64`, `windows-x64.exe` with `SHA256SUMS` verification and zero Node.js runtime dependency), zero-backend static web workbench embedded directly inside the binary (`niubigeo ui`) and deployed via GitHub Pages, and zero-dependency isomorphic TypeScript SDK (`src/sdk`) talking directly to `https://api.niubigeo.ai/v1` via Bearer authentication.
- Added one-line native installers (`install.sh` for macOS/Linux, `install.ps1` for Windows) and `niubigeo upgrade` self-update with SHA256 verification.
- Removed the legacy Node.js local server, local database/file persistence, OpenRouter/Ollama BYOK backend, and 10 legacy Playwright configs. The `v0.3.3` self-hosted codebase is archived on the `legacy/v0.3-selfhosted` branch.
- Added 5 workbench views (Diagnose, Competitors & Gaps, Monitoring, GEO Agent SSE, Exports & Usage + Webhooks), Light/Dark/System themes, trilingual `en` / `zh-CN` / `pt-BR` locales, 19 zero-key archived real showcase cases, IndexedDB local report caching, and strictly sanitized offline `.html` / `.md` / `.csv` / `.json` exports.
- Added `action.yml` for zero-Node GitHub Actions CI visibility gates (`niubigeo ci check` downloading the standalone Linux binary directly from GitHub Releases), `SKILL.md` for AI coding assistants, and a minimal Alpine Nginx `Dockerfile`.

## NiubiGEO v0.3.3 - 2026-11-03

- Add UTC date/model filters, per-observation keyword charts and CSV/JSON evidence exports.
- Export selected recognition reports and filtered measurement chart data.
- Add bounded CLI repeated sampling with a no-inference request estimate.
- Correct configured alias boundaries/Unicode matching and structured recommendation objects; preserve old history with a new matching protocol.
- Include worker heartbeat/status, comparable Diff warnings, failed-model retry, tags and sampling controls from PR #248, and fixes from PR #247.
- Clarify bilingual setup, result interpretation, local Ollama access and version documentation.
- See [release and upgrade notes](https://github.com/Albert-Weasker/niubigeo/blob/legacy/v0.3-selfhosted/docs/releases/v0.3.3.md) and the [73-issue triage ledger](https://github.com/Albert-Weasker/niubigeo/blob/legacy/v0.3-selfhosted/docs/issue-triage-v0.3.3.md). Earlier releases: [v0.3.2](https://github.com/Albert-Weasker/niubigeo/blob/legacy/v0.3-selfhosted/docs/releases/v0.3.2.md), [v0.3.1](https://github.com/Albert-Weasker/niubigeo/blob/legacy/v0.3-selfhosted/docs/releases/v0.3.1.md), [v0.3.0](https://github.com/Albert-Weasker/niubigeo/blob/legacy/v0.3-selfhosted/docs/releases/v0.3.0.md).

## NiubiGEO v0.2.1 - 2026-09-28

- Add 16 clickable platform logos that open the matching API key form.
- Add browser-scoped OpenRouter and custom OpenAI-compatible connections to the open-source workbench, including model discovery and manual model IDs.
- Allow mixed-source monitoring with separate endpoint/model identities, per-model search settings, independent evidence and failures.
- Show the complete current model catalog with mainstream-family and API-source filters; distinguish unverified custom search support.
- Keep credentials out of persisted settings and evidence, and allow operator opt-in for local model servers.

## NiubiGEO v0.2.0 - 2026-09-08

- Published the current project-based workbench: independent projects, model selection, monitoring configuration, domain recognition, cross-model evidence, keyword measurements and the scheduling worker.
- Added synchronized English/Chinese READMEs, updated vector logos and 20 real-domain Markdown cases with original answers and screenshots. Ten cases are partial; failures remain visible.
- The Docker image builds from the release tag's commit for Linux amd64 and arm64. Version, source labels, assets, project creation and persistence are checked before version tags and `latest` are written. Prereleases never update `latest`.
- Published directly by maintainer authorization with the [known issues and acceptance gaps](https://github.com/Albert-Weasker/niubigeo/blob/legacy/v0.3-selfhosted/docs/releases/v0.2.0.md) disclosed. Earlier blocked candidate records remain unchanged.

## v0.2.0-rc.1 candidate - Unpublished

- Added a frozen twenty-domain study, isolated API-based example commands, cumulative cost reservation, and evidence exports. All twenty domains were attempted; eleven produced eligible neutral keywords. Ten cases retain partial analysis failures. The original failed preflight is preserved separately.
- Added bilingual candidate READMEs, case pages, a static brand website, and current architecture, methodology, evidence, deployment, and upgrade documentation.
- Updated the candidate image to launch the current product server and include the new vector brand assets. The optional Compose worker uses the same product data root.
- Added candidate/stable image policy checks. Manual and prerelease builds do not move `latest`; stable promotion requires an explicitly accepted existing digest.
- Fixed model catalog recovery after a failed request, project selection URL synchronization, and keyword chart grouping and missing-value breaks. Preserved the preceding failed cycles; no frozen domain or model inputs changed.
- Existing product limitations remain recorded in `docs/limitations.md`. This is not a published release, a migration guarantee, or twenty successful business validations.

## v0.1.0-alpha - 2026-09-04

Initial open-source alpha for NiubiGEO.

Highlights:

- Self-hosted AI brand visibility audits.
- BYOK provider catalog for OpenRouter, OpenAI, Anthropic, Google Gemini, Perplexity, and DeepSeek.
- Audit plan confirmation before provider calls.
- Branded, discovery, comparison, and keyword-driven questions.
- Multi-model comparison through OpenRouter or direct provider keys.
- Human-readable brand competition reports with source and answer evidence.
- Confirmed competitors separated from possibly related brands.
- English and Simplified Chinese UI/report support.
- Docker and Node.js local startup paths.
- GitHub Container Registry image: `ghcr.io/albert-weasker/niubigeo:v0.1.0-alpha`.
