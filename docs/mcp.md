# NiubiGEO Official MCP Server

**No Black-Box GEO. Own the Raw Citation Evidence.**

Connect **Claude Desktop**, **Claude Code**, **Cursor**, **Windsurf**, **VS Code Copilot**, or any Model Context Protocol (MCP) client directly to **NiubiGEO** for live multi-AI search visibility audits, competitor citation gaps, **Find Your Customers** verified B2B lead discovery & 1v1 outreach, and the hosted GEO Agent — across `ChatGPT`, `Perplexity`, `Claude`, `Gemini`, `DeepSeek`, `Doubao (豆包)`, `Kimi`, `Qwen (通义千问)`, and `Tencent Yuanbao (腾讯元宝)`.

- **Official Platform & Cloud:** https://niubigeo.ai?utm_source=mcp&utm_medium=docs
- **Get Developer API Key (`ngk_live_...`):** https://niubigeo.ai/platform?utm_source=mcp&utm_medium=docs
- **Platform API Reference:** https://niubigeo.ai/platform/docs?utm_source=mcp&utm_medium=docs
- **Live 75-Brand AI Visibility Benchmarks:** https://niubigeo.ai/research?utm_source=mcp&utm_medium=docs

---

## Quick Setup

### Option 1 — Standalone Native Binary (Fastest, Zero Node.js)

Install once:

```bash
curl -fsSL https://raw.githubusercontent.com/Albert-Weasker/niubigeo/main/install.sh | sh
```

Add to **Claude Desktop** (`claude_desktop_config.json`), **Cursor** (`.cursor/mcp.json`), or **Windsurf**:

```json
{
  "mcpServers": {
    "niubigeo": {
      "command": "niubigeo",
      "args": ["mcp"],
      "env": {
        "NIUBIGEO_API_KEY": "ngk_live_..."
      }
    }
  }
}
```

### Option 2 — Claude Code CLI

```bash
claude mcp add niubigeo -e NIUBIGEO_API_KEY=ngk_live_... -- niubigeo mcp
```

### Option 3 — Docker (GHCR, Zero Local Install)

```json
{
  "mcpServers": {
    "niubigeo": {
      "command": "docker",
      "args": [
        "run", "-i", "--rm",
        "-e", "NIUBIGEO_API_KEY",
        "ghcr.io/albert-weasker/niubigeo-cli:latest",
        "mcp"
      ],
      "env": {
        "NIUBIGEO_API_KEY": "ngk_live_..."
      }
    }
  }
}
```

> **Try without an API key:** Leave `NIUBIGEO_API_KEY` empty to start the server immediately and call `niubigeo_get_benchmark_case` across 19 real archived audits (`PostHog`, `Vercel`, `Supabase`, `Cloudflare`, `Linear`, `Figma`, and more).

---

## Available MCP Tools (11)

| Tool | Description | Auth |
| :--- | :--- | :--- |
| `niubigeo_get_benchmark_case` | Inspect 19 real multi-AI brand visibility benchmark audits | None |
| `niubigeo_get_account` | Check API key status, active plan, and remaining credits | `ngk_live_...` |
| `niubigeo_profile_brand` | Extract brand positioning, ICP, and search context from a domain or `owner/repo` | `ngk_live_...` |
| `niubigeo_diagnose_visibility` | Run or fetch live multi-AI diagnosis across 9 global & Chinese AI engines | `ngk_live_...` |
| `niubigeo_get_citation_gaps` | List competing brands and exact third-party URLs cited over you | `ngk_live_...` |
| `niubigeo_audit_github_repo` | Audit an open-source GitHub repo's AI search discoverability | `ngk_live_...` |
| `niubigeo_discover_customers` | Find Your Customers: discover ICP-matched B2B buyers with hard-redacted preview | `ngk_live_...` |
| `niubigeo_unlock_customers` | Unlock valid-only verified B2B contacts with automatic refund for invalid entries | `ngk_live_...` |
| `niubigeo_list_customer_pool` | Query unlocked B2B customer pool by country, industry, status, or keyword | `ngk_live_...` |
| `niubigeo_generate_outreach_drafts` | Generate personalized 1v1 outreach icebreaker drafts for unlocked leads | `ngk_live_...` |
| `niubigeo_run_geo_agent` | Stream hosted multi-step GEO Agent with a `max_credits` budget cap | `ngk_live_...` |

## Resources & Prompts

- **Resources:** `niubigeo://docs/quickstart`, `niubigeo://benchmarks/index`
- **Prompts:** `audit-brand-geo` (`target`), `find-b2b-customers` (`domain`)
