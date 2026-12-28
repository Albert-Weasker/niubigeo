# NiubiGEO

**No Black-Box GEO. Own the Raw Citation Evidence.**

**NiubiGEO** is the end-to-end **Generative Engine Optimization (GEO)** platform connecting **open-source AI visibility auditing**, **competitor citation gap analysis**, **Find Your Customers (verified B2B lead discovery & 1v1 outreach)**, and **global real-device AI testing with turnkey off-page citation execution** — across `ChatGPT`, `Perplexity`, `Claude`, `Gemini`, `DeepSeek`, `Doubao (豆包)`, `Kimi`, `Qwen (通义千问)`, and `Tencent Yuanbao (腾讯元宝)`.

- **Official Website & Cloud Workspace:** https://niubigeo.ai?utm_source=pypi&utm_medium=package_readme
- **Platform API Console (Get `ngk_live_...` Key):** https://niubigeo.ai/platform?utm_source=pypi&utm_medium=package_readme
- **API Documentation:** https://niubigeo.ai/platform/docs?utm_source=pypi&utm_medium=package_readme
- **Live 75-Brand AI Visibility Benchmarks:** https://niubigeo.ai/research?utm_source=pypi&utm_medium=package_readme
- **Compare NiubiGEO vs Profound / Peec AI / Otterly / Semrush:** https://niubigeo.ai/compare?utm_source=pypi&utm_medium=package_readme
- **Global Real-Device Testing & Citation Execution:** https://niubigeo.ai/pricing?utm_source=pypi&utm_medium=package_readme
- **Open-Source GitHub Repository (Apache-2.0):** https://github.com/Albert-Weasker/niubigeo

---

## Install

Zero external runtime dependencies (Python 3.9+ stdlib only):

```bash
pip install niubigeo
# or run directly with uv
uvx niubigeo --help
```

## Quick Start (CLI)

Configure your Developer API key from [niubigeo.ai/platform](https://niubigeo.ai/platform?utm_source=pypi&utm_medium=quickstart):

```bash
niubigeo auth set ngk_live_...

# Check account & available credits
niubigeo usage

# Run live multi-AI visibility diagnosis (domain or GitHub owner/repo)
niubigeo diagnose posthog.com --json

# Inspect competing brands & third-party citation gaps
niubigeo gaps posthog.com --json

# Find Your Customers: discover ICP-matched B2B leads, unlock valid-only contacts & inspect pool
niubigeo leads find "posthog.com"
niubigeo leads unlock lf_8f3a2c --tier standard --count 25
niubigeo leads pool --country US --json

# Stream hosted GEO Agent via SSE
niubigeo agent "Analyze competitor citation gaps for posthog.com" --max-credits 30
```

## Quick Start (Python SDK)

```python
import os
from niubigeo import NiubiGEOClient

client = NiubiGEOClient(api_key=os.environ["NIUBIGEO_API_KEY"])

# 1. Check available credits
me = client.get_me()
print("Available credits:", me["credits"]["available"])

# 2. Discover verified B2B customers & unlock valid contacts
preview = client.discover_leads(query="posthog.com")
settled = client.unlock_lead_order(preview["order_id"], tier="standard", requested_count=25)
print("Verified leads delivered:", settled["valid_delivered_count"])

# 3. Stream hosted GEO Agent via SSE
run = client.create_agent_run(
    goal="Analyze competitor citation gaps for posthog.com",
    max_credits=30,
    max_steps=4,
)
for event in client.stream_agent_events(run["agent_run_id"]):
    print(event["event"], event["data"])
```

## Full NiubiGEO Ecosystem

| Surface | Access | Link |
| :--- | :--- | :--- |
| **NiubiGEO Cloud** | Multi-brand workspace, 4-model raw evidence canvas, automated baselines | [niubigeo.ai](https://niubigeo.ai?utm_source=pypi&utm_medium=ecosystem) |
| **Platform API (`api.niubigeo.ai/v1`)** | Multi-AI web-search REST endpoints, `/v1/leads/*` & streaming Agent | [niubigeo.ai/platform/docs](https://niubigeo.ai/platform/docs?utm_source=pypi&utm_medium=ecosystem) |
| **Native Single-Binary CLI & Static Workbench** | Standalone macOS/Linux/Windows binary, TypeScript SDK & GitHub Action | [github.com/Albert-Weasker/niubigeo](https://github.com/Albert-Weasker/niubigeo) |
| **Global Human Execution** | Real-device AI calibration, buyer outreach & authority citation placement | [niubigeo.ai/pricing](https://niubigeo.ai/pricing?utm_source=pypi&utm_medium=ecosystem) |

Credentials are stored in `~/.config/niubigeo/config.json` (mode `0600`) or supplied via `NIUBIGEO_API_KEY`. Licensed under Apache-2.0.
