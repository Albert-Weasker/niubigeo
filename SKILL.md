---
name: niubigeo
description: Check AI visibility, discover verified B2B customers and run 1v1 outreach, inspect competitor citation gaps, and stream hosted GEO Agents via the standalone native niubigeo CLI against https://api.niubigeo.ai/v1.
---

# NiubiGEO CLI Skill

Use this skill when the user asks to measure AI visibility, inspect how ChatGPT / Perplexity / Claude / Gemini / DeepSeek / Doubao / Kimi / Qwen / Tencent Yuanbao cite or recommend a product or GitHub repo, find verified B2B customer leads and run 1v1 outreach, find third-party source gaps vs competitors, or run a GEO Agent workflow.

## Installation & Prerequisites

- Install the standalone native binary (zero Node.js dependency):
  - macOS / Linux: `curl -fsSL https://raw.githubusercontent.com/Albert-Weasker/niubigeo/main/install.sh | sh`
  - Windows (PowerShell): `irm https://raw.githubusercontent.com/Albert-Weasker/niubigeo/main/install.ps1 | iex`
- Requires `NIUBIGEO_API_KEY` (`ngk_live_...`) in the environment or saved via `niubigeo auth set ngk_live_...`.
- Obtain or top up keys at `https://niubigeo.ai/platform`.
- No local server, database, or Node.js runtime is required; all commands talk directly to `https://api.niubigeo.ai/v1`.

## Preferred Commands (Always Pass `--json` or `--md` for Structured Parsing)

1. **Check authentication and credit balance**:
   ```bash
   niubigeo auth status --json
   niubigeo usage --json
   ```

2. **Diagnose a domain or GitHub repository**:
   ```bash
   niubigeo diagnose posthog.com --json
   niubigeo diagnose owner/repo --json
   niubigeo diagnose posthog.com --out report.md
   ```

3. **Find verified B2B customers, unlock valid contacts, export Excel/CSV, and run 1v1 outreach**:
   ```bash
   niubigeo leads find "posthog.com" --json
   niubigeo leads unlock <order_id> --tier standard --count 25 --out leads.xlsx --json
   niubigeo leads pool --country US --json
   niubigeo leads drafts --ids 101,102 --pitch "Short value prop" --json
   niubigeo leads campaigns list --json
   niubigeo leads campaigns order --ids 101,102 --pitch "..." --reply-to sales@acme.com --mode review_first --json
   niubigeo leads channels list --json
   ```

4. **Find competitor suppression & missing third-party citation URLs**:
   ```bash
   niubigeo gaps posthog.com --json
   niubigeo competitors list --json
   ```

4. **Compose stateless atomic stages via pipes**:
   ```bash
   niubigeo context profile https://posthog.com --json \
     | niubigeo context prompts --count 6 --json \
     | niubigeo probe --stream --json \
     | niubigeo analyze --json
   ```

5. **Run a hosted GEO Agent with explicit credit budget**:
   ```bash
   niubigeo agent "Analyze competitor citation gaps for posthog.com and propose prioritized fixes" --max-credits 30 --json
   ```

6. **Audit API vs Agent credit analytics & logs**:
   ```bash
   niubigeo analytics --period weekly --json
   niubigeo logs --track api --json
   ```

7. **CI visibility gate**:
   ```bash
   niubigeo ci check --target posthog.com --metric recommendation --fail-under 35 --json
   ```

## Safety Rules

- Never print raw `ngk_live_...` keys into logs, commits, or exported reports.
- Always honor user-specified `--max-credits` budgets before running live probes or agent runs.
- Use `niubigeo probe --estimate` first when the user asks to estimate credits before spending.
