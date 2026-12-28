import { NiubiGEOClient, NiubiGEOError } from "../sdk/index.js";
import { resolveRuntimeAuth } from "./config.js";
import { ansi, flagBool, flagStr, parseArgs, printJson } from "./io.js";
import { handleAgentCommand } from "./commands/agent.js";
import { handleAuthCommand } from "./commands/auth.js";
import {
  handleCiCommand,
  handleCompetitorsCommand,
  handleDiagnoseCommand,
  handleGapsCommand,
} from "./commands/diagnose.js";
import {
  handleAnalyzeCommand,
  handleAttributionCommand,
  handleCitationsCommand,
  handleContextCommand,
  handleGrowthAtomicCommand,
  handleProbeCommand,
} from "./commands/stages.js";
import { handleLeadsCommand } from "./commands/leads.js";
import { handleMcpCommand } from "./commands/mcp.js";
import { handleUiCommand } from "./commands/ui.js";
import { handleUpgradeCommand } from "./commands/upgrade.js";
import {
  handleAnalyticsCommand,
  handleLogsCommand,
  handleMonitoringCommand,
  handleUsageCommand,
  handleWebhooksCommand,
} from "./commands/usage.js";

export const CLI_VERSION = "1.1.1";

const HELP_TEXT = `NiubiGEO v${CLI_VERSION} — Zero-backend AI visibility CLI & static workbench

Usage:
  niubigeo <command> [options]

Core Commands:
  login | auth set <key>      Save API key (ngk_live_...) to ~/.config/niubigeo/config.json (0600)
  auth status | clear         Inspect or remove saved credentials
  ui [--port 8787]            Launch local zero-backend static web workbench
  mcp                         Start official stdio MCP server (Claude / Cursor / ChatGPT)
  diagnose <domain|owner/repo> Run multi-AI diagnosis (--models, --atomic, --out report.md|.html, --json)
  leads <subcommand>          Find verified B2B customers, unlock contacts, export XLSX/CSV & run 1v1 outreach
                              (find | order | unlock | export | pool | drafts | campaigns | channels)
  gaps [target]               Inspect competitor suppression & missing third-party URL sources
  competitors <subcommand>    list | analysis <brand_id> <competitor_id> | diagnose <competitor_id>
  agent "<goal>"              Stream hosted GEO Agent via SSE (or: agent run|list|inspect|cancel)
  monitoring <subcommand>     list <brand_id> | create | snapshot <baseline_id> | diff <baseline_id>
  usage [--period monthly]    Show API credit balance & recent ledger
  analytics [--period weekly] Dual-track API vs Agent analytics (daily|weekly|monthly|yearly)
  logs [--track api|agent]    Inspect Atomic API request logs or Managed Agent runs
  webhooks <subcommand>       list | create | rotate | test | deliveries | delete
  ci check --fail-under <pct> CI visibility gate (exits 2 when below threshold)
  upgrade [--version v1.x.y]  Self-upgrade standalone binary with SHA256 verification

Atomic Pipeline (pipeable with --json and stdin |):
  context profile <target>    Extract structured brand or GitHub repo profile
  context prompts             Generate or validate buyer prompts
  probe [--estimate|--stream] Run live multi-AI web probe
  citations clean             Strip own/competitor domains & classify third-party sources
  analyze                     Deep mention, ranking & citation analysis
  attribution                 Competitor suppression attribution
  plans | media | audiences   Match growth plans, vertical media, or ICP audiences
  audit-repo <owner/repo>     Audit GitHub repository AI citation readiness
  compare                     Diff two runs or analyses

Global Options:
  -k, --key <ngk_live_...>    Override API key (or set NIUBIGEO_API_KEY)
  --api-url <url>             Override API gateway URL (default: https://api.niubigeo.ai)
  --json                      Output sanitized JSON
  --md                        Output clean Markdown (diagnose / gaps)
  -h, --help                  Show help
  -v, --version               Show version

Docs & API Keys: https://niubigeo.ai/platform/docs
`;

function createAuthenticatedClient(flags: ReturnType<typeof parseArgs>["flags"]): NiubiGEOClient {
  const auth = resolveRuntimeAuth({
    key: flagStr(flags, "key", "api-key"),
    apiUrl: flagStr(flags, "api-url", "base-url"),
  });
  if (!auth.apiKey) {
    throw new Error(
      'Missing API key. Run "niubigeo login", pass --key ngk_live_..., or set NIUBIGEO_API_KEY. Get one at https://niubigeo.ai/platform'
    );
  }
  return new NiubiGEOClient({ apiKey: auth.apiKey, baseUrl: auth.apiUrl });
}

export async function runCli(argv: string[]): Promise<number> {
  const parsed = parseArgs(argv);
  const [cmd, ...rest] = parsed.positionals;

  if (flagBool(parsed.flags, "version") && !cmd) {
    process.stdout.write(`${CLI_VERSION}\n`);
    return 0;
  }

  if (!cmd || flagBool(parsed.flags, "help") || cmd === "help") {
    process.stdout.write(HELP_TEXT);
    return 0;
  }

  const subArgs = { positionals: rest, flags: parsed.flags };

  try {
    if (cmd === "ui") {
      return await handleUiCommand(subArgs);
    }
    if (cmd === "mcp") {
      return await handleMcpCommand(subArgs);
    }
    if (cmd === "upgrade") {
      return await handleUpgradeCommand(subArgs, CLI_VERSION);
    }
    if (cmd === "login") {
      return await handleAuthCommand("login", subArgs);
    }
    if (cmd === "logout") {
      return await handleAuthCommand("logout", subArgs);
    }
    if (cmd === "auth") {
      const [sub = "status", ...authRest] = rest;
      return await handleAuthCommand(sub, { positionals: authRest, flags: parsed.flags });
    }

    const client = createAuthenticatedClient(parsed.flags);

    switch (cmd) {
      case "diagnose":
        return await handleDiagnoseCommand(client, subArgs);
      case "leads":
      case "customers":
        return await handleLeadsCommand(client, subArgs);
      case "gaps":
        return await handleGapsCommand(client, subArgs);
      case "competitors":
        return await handleCompetitorsCommand(client, subArgs);
      case "agent":
        return await handleAgentCommand(client, subArgs);
      case "usage":
        return await handleUsageCommand(client, subArgs);
      case "analytics":
        return await handleAnalyticsCommand(client, subArgs);
      case "logs":
        return await handleLogsCommand(client, subArgs);
      case "monitoring":
        return await handleMonitoringCommand(client, subArgs);
      case "webhooks":
        return await handleWebhooksCommand(client, subArgs);
      case "ci":
        return await handleCiCommand(client, subArgs);
      case "context":
        return await handleContextCommand(client, subArgs);
      case "probe":
        return await handleProbeCommand(client, subArgs);
      case "citations":
        return await handleCitationsCommand(client, subArgs);
      case "analyze":
        return await handleAnalyzeCommand(client, subArgs);
      case "attribution":
        return await handleAttributionCommand(client, subArgs);
      case "plans":
      case "media":
      case "audiences":
      case "audit-repo":
      case "compare":
        return await handleGrowthAtomicCommand(cmd, client, subArgs);
      default:
        throw new Error(`Unknown command "${cmd}". Run "niubigeo --help" for usage.`);
    }
  } catch (err) {
    if (flagBool(parsed.flags, "json")) {
      if (err instanceof NiubiGEOError) {
        printJson({
          error: {
            code: err.code,
            status: err.status,
            message: err.message,
            retryable: err.retryable,
            request_id: err.requestId,
          },
        });
      } else {
        printJson({ error: { code: "cli_error", message: err instanceof Error ? err.message : String(err) } });
      }
      return 1;
    }

    if (err instanceof NiubiGEOError) {
      process.stderr.write(`${ansi.red(`API Error (${err.status} ${err.code}):`)} ${err.message}\n`);
      if (err.status === 401 || err.status === 402) {
        process.stderr.write(`${ansi.dim("Manage keys & credits: https://niubigeo.ai/platform")}\n`);
      }
      return 1;
    }

    process.stderr.write(`${ansi.red("Error:")} ${err instanceof Error ? err.message : String(err)}\n`);
    return 1;
  }
}
