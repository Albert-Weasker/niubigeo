<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/niubigeo-lockup.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/niubigeo-lockup-light.svg">
    <img src="assets/brand/niubigeo-lockup-light.svg" width="300" alt="NiubiGEO">
  </picture>
</p>

<p align="center">
  <strong>Open-source standalone CLI, TypeScript SDK, and zero-backend workbench for auditing brand visibility, competitor rankings, and citation gaps across AI search engines — powered by the NiubiGEO Platform API and Cloud.</strong>
</p>

<p align="center">
  <strong>Supported AI Engines:</strong>
  ChatGPT · Perplexity · Claude · Gemini · DeepSeek · Doubao (豆包) · Kimi · Qwen (通义千问) · Tencent Yuanbao (腾讯元宝)
</p>

<p align="center">
  <a href="https://niubigeo.ai?utm_source=github&utm_medium=readme_nav">NiubiGEO Cloud</a> ·
  <a href="https://niubigeo.ai/platform/docs?utm_source=github&utm_medium=readme_nav">Platform API Docs</a> ·
  <a href="https://albert-weasker.github.io/niubigeo/">Static Workbench Demo</a> ·
  <a href="CHANGELOG.md#niubigeo-v100---2026-12-21">What's New in v1.0</a> ·
  <a href="https://niubigeo.ai/compare?utm_source=github&utm_medium=readme_nav">Compare Tools</a> ·
  <a href="https://niubigeo.ai/learn/principles?utm_source=github&utm_medium=readme_nav">GEO Principles</a> ·
  <a href="README.zh-CN.md">简体中文</a>
</p>

---

## Live Demos: Developer CLI & Full Cloud Platform

### 1. Standalone CLI Diagnostics & Streaming GEO Agent

Run live domain or GitHub repository (`owner/repo`) audits, inspect third-party citation gaps against competitors, and stream multi-step Hosted GEO Agent runs via SSE straight from any terminal or CI — no Node.js runtime required:

<p align="center">
  <img src="./docs/assets/niubigeo-cli-demo.gif" alt="NiubiGEO v1.0 CLI Live Diagnosis on posthog.com and SSE Agent Stream" width="100%" />
</p>

### 2. NiubiGEO Cloud — Full Diagnosis, 190+ Citations & Global Execution

Recorded live on [niubigeo.ai](https://niubigeo.ai?utm_source=github&utm_medium=readme_cloud_demo): multi-model brand audit for `posthog.com` (`Amplitude 8/30` vs `PostHog 7/30`), 190 third-party source citations linked to raw ChatGPT/AI answer evidence, and optional **Global Real-Device AI Testing & Off-Page Citation Execution** directly inside the Cloud workspace:

<p align="center">
  <a href="https://niubigeo.ai?utm_source=github&utm_medium=readme_cloud_demo">
    <img src="./docs/assets/niubigeo-cloud-demo.gif" alt="NiubiGEO Cloud — Multi-Model Diagnosis, Competitor Leaderboard, 190 Citations, Raw Evidence, and Global Real-Device AI Testing" width="100%" />
  </a>
</p>

---

## NiubiGEO `v1.0` Architecture & Edition Matrix

```text
Standalone Native Binary (niubigeo) / Zero-Backend Static SPA / GitHub Action / Coding Agent
                    │
                    │  Authorization: Bearer ngk_live_...
                    ▼
         https://api.niubigeo.ai/v1   (Stateless REST + SSE)
```

| Edition | What It Is | Deployment & Keys | Pricing / License |
| :--- | :--- | :--- | :--- |
| **Open-Source CLI, SDK & Workbench (`v1.0`)** | Single-file native `niubigeo` binary (macOS / Linux / Windows) with embedded static workbench (19 zero-key real showcase cases), zero-dependency TypeScript SDK, GitHub Action (`action.yml`), and coding-agent `SKILL.md` | **Zero Node.js, zero backend, zero database.** Browse archived showcase cases with no key; pass `ngk_live_...` for live runs (**no OpenRouter / OpenAI / Ollama BYOK required**) | `Apache-2.0` (open-source client is free; live API calls bill by credits) |
| **NiubiGEO Platform API (`api.niubigeo.ai/v1`)** | Stateless REST endpoints (context, prompts, multi-AI probes, citation cleaning, analysis, competitor attribution, monitoring, webhooks) & SSE Hosted GEO Agent | Standard `Authorization: Bearer ngk_live_...` to live multi-AI web-search gateway | Pay-as-you-go credits at [niubigeo.ai/platform](https://niubigeo.ai/platform?utm_source=github&utm_medium=readme_matrix) (no mandatory monthly commitment) |
| **NiubiGEO Cloud (`niubigeo.ai`)** | Fully managed multi-brand collaboration workspace, automated baseline monitoring, and full citation evidence canvas | Ready in browser; **no third-party model BYOK** | `Free` starter · transparent `Plus` / `Pro` plans · `Enterprise` |
| **Global Human Execution & Real-Device Testing** | Multi-region real-device AI calibration, buyer outreach, and third-party community & authority-media citation placement | Triggered and verified directly from citation gaps inside [niubigeo.ai](https://niubigeo.ai/pricing?utm_source=github&utm_medium=readme_matrix) | Pay-per-service with credits or custom `Enterprise` delivery |

> **`v0.3` → `v1.0` Architecture Note:** Starting with `v1.0.0`, NiubiGEO removes the legacy local Node/Docker database server and multi-provider OpenRouter/Ollama BYOK setup in favor of a single-file native binary + embedded static workbench + credit-based Platform API (`api.niubigeo.ai/v1`). See [CHANGELOG.md](CHANGELOG.md#niubigeo-v100---2026-12-21) for full changes, or browse the archived self-hosted codebase on [`legacy/v0.3-selfhosted`](https://github.com/Albert-Weasker/niubigeo/tree/legacy/v0.3-selfhosted).

---

## Quick Start

### Install Standalone Binary (Zero Node.js Dependency)

Every release ships SHA256-verified standalone binaries for `darwin-arm64`, `darwin-x64`, `linux-x64`, `linux-arm64`, and `windows-x64.exe` on [GitHub Releases](https://github.com/Albert-Weasker/niubigeo/releases).

```bash
# macOS & Linux
curl -fsSL https://raw.githubusercontent.com/Albert-Weasker/niubigeo/main/install.sh | sh
```

```powershell
# Windows (PowerShell)
irm https://raw.githubusercontent.com/Albert-Weasker/niubigeo/main/install.ps1 | iex
```

### Step 1 — Explore 19 Real Cases Locally (No API Key Required)

```bash
niubigeo ui --port 8787
```

Launches `http://127.0.0.1:8787` directly from the static workbench embedded inside the binary (or open the hosted static mirror at [albert-weasker.github.io/niubigeo](https://albert-weasker.github.io/niubigeo/)). Inspect **19 real archived showcase cases** (`PostHog`, `Vercel`, `Supabase`, `Sentry`, `Linear`, `Notion`, `Figma`, `Cloudflare`, `GitHub`, `GitLab`, `Docker`, and more) immediately with zero API key. Supports Light/Dark/System themes, `en` / `zh-CN` / `pt-BR`, IndexedDB local history caching, and offline sanitized `.html` / `.md` / `.csv` / `.json` report exports.

| Light Mode — Diagnose & Raw Evidence | Dark Mode — Competitors & Source Gaps |
| :---: | :---: |
| ![NiubiGEO Open-Source Static Workbench Light Mode Diagnose](./docs/assets/screenshots/workbench-light-diagnose.png) | ![NiubiGEO Open-Source Static Workbench Dark Mode Competitors and Gaps](./docs/assets/screenshots/workbench-dark-competitors.png) |

### Step 2 — Run Live Multi-AI Diagnostics from Terminal

Get a pay-as-you-go key (`ngk_live_...`) at [niubigeo.ai/platform](https://niubigeo.ai/platform?utm_source=github&utm_medium=readme_quickstart) (or paste it into the workbench top bar):

```bash
# Save API key locally (~/.config/niubigeo/config.json, chmod 0600)
# Or set NIUBIGEO_API_KEY in your environment
niubigeo auth set ngk_live_...

# Diagnose a commercial domain or GitHub repository and export a standalone sanitized report
niubigeo diagnose posthog.com --out report.html
niubigeo diagnose Albert-Weasker/niubigeo --json

# Inspect competitor citation gaps, stream the Hosted GEO Agent, and audit credit usage
niubigeo gaps posthog.com
niubigeo agent "Profile posthog.com and output 2 prioritized citation fixes." --max-credits 30
niubigeo usage
```

Sample terminal output from a live run on `posthog.com`:

```text
PostHog (posthog.com)
Mention: 100.0%  ·  Recommendation: 50.0%  ·  Top-Pick: 50.0%  ·  Citations: 5
Platform: deepseek (100.0% / 50.0% / 50.0% / completed)
Competitors: Matomo (50.0%), Amplitude (50.0%), Mixpanel (50.0%), OpenLens (50.0%)
Third-Party Citations: databuddy.cc, datadab.com, github.com, selfhosting.sh, visionlabs.com
```

### CLI Command Reference

| Command | Purpose |
| :--- | :--- |
| `niubigeo login` / `auth set <key>` / `auth status` / `auth clear` | Save, verify, or remove `ngk_live_...` (`0600`); overridden by `NIUBIGEO_API_KEY` or `--key` |
| `niubigeo ui [--port 8787]` | Serve the embedded zero-backend static web workbench locally |
| `niubigeo diagnose <domain\|owner/repo>` | Multi-AI diagnosis (`--models`, `--atomic`, `--max-credits`, `--out report.html\|.md\|.csv\|.json`, `--json`, `--md`) |
| `niubigeo gaps [target]` | Inspect competing brands and missing high-authority third-party citation URLs |
| `niubigeo competitors list\|analysis\|diagnose` | Inspect tracked competitors or run an independent competitor diagnosis |
| `niubigeo agent "<goal>" [--max-credits 30]` | Stream Hosted GEO Agent steps via SSE (`agent list\|inspect\|cancel`) |
| `niubigeo monitoring list\|create\|snapshot\|diff` | Manage fixed-scope monitoring baselines and snapshot diffs |
| `niubigeo usage` / `analytics --period weekly` / `logs --track api\|agent` | Audit credit balance, dual-track API vs Agent spend, and separated request/run logs |
| `niubigeo webhooks list\|create\|rotate\|test\|deliveries` | Configure outbound webhooks and HMAC signing secrets |
| `niubigeo ci check --target acme.com --fail-under 35` | Visibility regression gate (exits `0` on pass, `2` below threshold) |
| `niubigeo upgrade [--version v1.x.y]` | Self-upgrade the standalone binary with SHA256 verification |

All atomic pipeline stages support `--json` and stdin/stdout pipes:

```bash
niubigeo context profile https://posthog.com --json \
  | niubigeo context prompts --count 6 --json \
  | niubigeo probe --stream --json \
  | niubigeo analyze --json
```

---

## CI/CD GitHub Action, TypeScript SDK & AI Coding Agents

### GitHub Action (`action.yml`)

Downloads the SHA256-verified Linux standalone binary directly from GitHub Releases (no Node.js setup step, ~1s startup). See [`.github/workflows/geo-check-example.yml`](.github/workflows/geo-check-example.yml):

```yaml
- name: Check AI visibility with NiubiGEO
  uses: Albert-Weasker/niubigeo@v1
  with:
    api-key: ${{ secrets.NIUBIGEO_API_KEY }}
    target: posthog.com
    run-fresh: "true"
    metric: recommendation
    fail-under: "35"
    report-path: geo-report.md
```

### TypeScript SDK (`src/sdk`)

Zero runtime dependencies; works identically in Node 20+, Bun, Deno, and browsers using native `fetch` and Web Streams (installable directly from GitHub via `npm install github:Albert-Weasker/niubigeo` or vendored from [`src/sdk/`](src/sdk/)):

```ts
import { NiubiGEOClient } from "./src/sdk/index.js";

const client = new NiubiGEOClient({
  apiKey: process.env.NIUBIGEO_API_KEY!,
});

const me = await client.getMe();
console.log("Available credits:", me.credits.available);

const analytics = await client.getUsageAnalytics({ period: "weekly" });
console.log(analytics.overview.api_spend.credits, analytics.overview.agent_spend.credits);

const run = await client.createAgentRun({
  goal: "Analyze competitor citation gaps for posthog.com",
  max_credits: 30,
  max_steps: 4,
});

for await (const event of client.streamAgentEvents(run.agent_run_id)) {
  console.log(event.event, event.data);
}
```

### AI Coding Agents (`SKILL.md`)

Point **Claude Code**, **Cursor**, **Codex**, or **Gemini CLI** to [`SKILL.md`](SKILL.md) to run `niubigeo diagnose ... --json` and `niubigeo gaps ... --json` directly inside your repository while honoring explicit `--max-credits` guardrails.

---

## How NiubiGEO Compares

| Dimension | NiubiGEO (Open-Source + Cloud + Execution) | Monitoring-Only GEO SaaS (Profound, Peec AI, Otterly.AI) | Traditional SEO Suites (Semrush, Ahrefs) |
| :--- | :--- | :--- | :--- |
| **Open-Source CLI, SDK & CI Gate** | Apache-2.0 standalone native CLI, TypeScript SDK, `action.yml` CI gate, `SKILL.md`, auditable sanitizer | Closed web dashboards; API access restricted to higher/enterprise tiers | Web suites with SEO-centric APIs; no open-source GEO CLI/workbench |
| **Target Assets** | Commercial domains **and** GitHub open-source repositories (`owner/repo`) | Commercial domains & brands only | Commercial domains & search keywords |
| **AI Engine Coverage** | Global (`ChatGPT`, `Perplexity`, `Claude`, `Gemini`, `DeepSeek`) + China (`Doubao`, `Kimi`, `Qwen`, `Tencent Yuanbao`) | Primarily Western English engines | Traditional SERP focus with limited AI overview add-ons |
| **Pricing Entry & Billing** | Zero-key 19-case showcase + pay-as-you-go Platform API credits + transparent `Free` / `Plus` / `Pro` Cloud | Monthly subscription minimums or sales-gated enterprise contracts | Seat-based subscriptions plus paid AI add-ons |
| **Post-Audit Execution** | Raw answer evidence + third-party citation gap URLs + optional **Global Real-Device AI Testing & off-page community/media placement** | Monitoring charts and recommendations only | SEO backlink/content tools; no real-device AI recommendation verification |

Full side-by-side breakdowns: [niubigeo.ai/compare](https://niubigeo.ai/compare?utm_source=github&utm_medium=readme_compare) ([vs Profound](https://niubigeo.ai/compare/niubigeo-vs-profound?utm_source=github&utm_medium=readme_compare) · [vs Peec AI & Otterly.AI](https://niubigeo.ai/compare/niubigeo-vs-peec-otterly?utm_source=github&utm_medium=readme_compare) · [vs Semrush & Ahrefs](https://niubigeo.ai/compare/niubigeo-vs-semrush-ahrefs?utm_source=github&utm_medium=readme_compare)).

---

## Documentation, Data Privacy & Legacy `v0.3`

### Official Resources

- **Cloud & Developer Platform:** [niubigeo.ai](https://niubigeo.ai?utm_source=github&utm_medium=readme_footer) · [Platform Console](https://niubigeo.ai/platform?utm_source=github&utm_medium=readme_footer) · [API Reference](https://niubigeo.ai/platform/docs?utm_source=github&utm_medium=readme_footer)
- **GEO Knowledge Base:** [GEO Principles](https://niubigeo.ai/learn/principles?utm_source=github&utm_medium=readme_footer) · [GEO Methods](https://niubigeo.ai/learn/methods?utm_source=github&utm_medium=readme_footer) · [GEO Glossary](https://niubigeo.ai/learn/glossary?utm_source=github&utm_medium=readme_footer)
- **Comparisons & Global Execution:** [Compare Platforms](https://niubigeo.ai/compare?utm_source=github&utm_medium=readme_footer) · [Pricing & Global Human Execution](https://niubigeo.ai/pricing?utm_source=github&utm_medium=readme_footer)
- **Release Notes & Binaries:** [CHANGELOG.md](CHANGELOG.md) · [GitHub Releases](https://github.com/Albert-Weasker/niubigeo/releases)

### Credential Hygiene & Export Sanitization

- **Local-only key storage:** CLI saves credentials to `~/.config/niubigeo/config.json` (`0600`) or reads `NIUBIGEO_API_KEY`. The static web workbench stores keys strictly in browser `localStorage` or session-only memory and sends `Authorization: Bearer` directly to `https://api.niubigeo.ai/v1`.
- **Sanitized offline reports:** All exported `.html`, `.md`, `.csv`, and `.json` files pass through the allowlist sanitizer in [`src/sdk/sanitize.ts`](src/sdk/sanitize.ts), stripping API keys, authorization tokens, and internal upstream metadata.
- **Static Docker option:** Build a minimal Alpine Nginx container serving only `dist/web` via `docker build -t niubigeo-workbench . && docker run --rm -p 8787:8080 niubigeo-workbench`.

### Legacy `v0.3.x` Self-Hosted Archive & License

Need the earlier self-hosted Node.js BYOK architecture (OpenRouter / Ollama / local file storage)? It remains preserved on the [`legacy/v0.3-selfhosted`](https://github.com/Albert-Weasker/niubigeo/tree/legacy/v0.3-selfhosted) branch and the `v0.3.3` tag.

Licensed under the [Apache-2.0 License](LICENSE).
