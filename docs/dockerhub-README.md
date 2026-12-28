# NiubiGEO CLI & MCP Server (`herche/niubigeo-cli`)

**No Black-Box GEO. Own the Raw Citation Evidence.**

**NiubiGEO** is the end-to-end **Generative Engine Optimization (GEO)** platform connecting **open-source AI visibility auditing**, **competitor citation gap analysis**, **Find Your Customers (verified B2B lead discovery & 1v1 outreach)**, **official MCP Server (11 tools)**, and **global real-device AI testing with turnkey off-page citation execution** — across `ChatGPT`, `Perplexity`, `Claude`, `Gemini`, `DeepSeek`, `Doubao (豆包)`, `Kimi`, `Qwen (通义千问)`, and `Tencent Yuanbao (腾讯元宝)`.

- **Official Website & Cloud Workspace:** https://niubigeo.ai?utm_source=dockerhub&utm_medium=repo_readme
- **Platform API Console (Get `ngk_live_...` Key):** https://niubigeo.ai/platform?utm_source=dockerhub&utm_medium=repo_readme
- **API Documentation:** https://niubigeo.ai/platform/docs?utm_source=dockerhub&utm_medium=repo_readme
- **Live 75-Brand AI Visibility Benchmarks (CERN Zenodo DOI `10.5281/zenodo.25710420`):** https://niubigeo.ai/research?utm_source=dockerhub&utm_medium=repo_readme
- **Compare NiubiGEO vs Profound / Peec AI / Otterly / Semrush:** https://niubigeo.ai/compare?utm_source=dockerhub&utm_medium=repo_readme
- **Global Real-Device Testing & Citation Execution:** https://niubigeo.ai/pricing?utm_source=dockerhub&utm_medium=repo_readme
- **GitHub Source (Apache-2.0):** https://github.com/Albert-Weasker/niubigeo

---

## Quick Start

Multi-arch image (`linux/amd64`, `linux/arm64`), non-root runtime, zero local database required.

### Launch the Built-In Static Workbench (19 Real Brand Audits)

```bash
docker run --rm -p 8787:8787 herche/niubigeo-cli ui --host 0.0.0.0 --port 8787 --no-open
```

Open `http://127.0.0.1:8787` to inspect 19 archived multi-model audits (`PostHog`, `Vercel`, `Supabase`, `Cloudflare`, `Linear`, `Figma`, and more).

### Run as Official MCP Server (Claude Desktop / Cursor / Windsurf)

```bash
docker run -i --rm -e NIUBIGEO_API_KEY=ngk_live_... herche/niubigeo-cli mcp
```

### Run Live Multi-AI Diagnostics & Find Your Customers

Get an API key at [niubigeo.ai/platform](https://niubigeo.ai/platform?utm_source=dockerhub&utm_medium=quickstart):

```bash
# Multi-AI brand or GitHub repo diagnosis
docker run --rm -e NIUBIGEO_API_KEY=ngk_live_... herche/niubigeo-cli diagnose posthog.com

# Third-party citation gaps & competing brands
docker run --rm -e NIUBIGEO_API_KEY=ngk_live_... herche/niubigeo-cli gaps posthog.com

# Find Your Customers: discover ICP-matched B2B buyers & unlock verified contacts
docker run --rm -e NIUBIGEO_API_KEY=ngk_live_... herche/niubigeo-cli leads find "posthog.com"
docker run --rm -e NIUBIGEO_API_KEY=ngk_live_... -v "$PWD:/out" \
  herche/niubigeo-cli leads unlock lf_8f3a2c --tier standard --count 25 --out /out/leads.xlsx

# Stream hosted GEO Agent via SSE
docker run --rm -e NIUBIGEO_API_KEY=ngk_live_... \
  herche/niubigeo-cli agent "Profile posthog.com and output 2 prioritized citation fixes." --max-credits 30

# CI visibility gate (non-zero exit if below threshold)
docker run --rm -e NIUBIGEO_API_KEY=ngk_live_... \
  herche/niubigeo-cli ci check --target posthog.com --metric recommendation --fail-under 35 --json
```

## Full NiubiGEO Ecosystem

| Surface | Access | Link |
| :--- | :--- | :--- |
| **NiubiGEO Cloud** | Multi-brand workspace, 4-model raw evidence canvas, automated baselines | [niubigeo.ai](https://niubigeo.ai?utm_source=dockerhub&utm_medium=ecosystem) |
| **Platform API (`api.niubigeo.ai/v1`)** | Multi-AI web-search REST endpoints, `/v1/leads/*` & streaming Agent | [niubigeo.ai/platform/docs](https://niubigeo.ai/platform/docs?utm_source=dockerhub&utm_medium=ecosystem) |
| **Native Single-Binary CLI & GitHub Action** | macOS / Linux / Windows standalone binary + `Albert-Weasker/niubigeo@v1` | [github.com/Albert-Weasker/niubigeo](https://github.com/Albert-Weasker/niubigeo) |
| **Global Human Execution** | Real-device AI calibration, buyer outreach & authority citation placement | [niubigeo.ai/pricing](https://niubigeo.ai/pricing?utm_source=dockerhub&utm_medium=ecosystem) |

Licensed under Apache-2.0.
