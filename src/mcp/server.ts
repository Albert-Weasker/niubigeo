/**
 * Zero-dependency Official NiubiGEO MCP Server (JSON-RPC 2.0 over stdio).
 *
 * Compatible with Claude Desktop, Claude Code, Cursor, Windsurf, ChatGPT MCP,
 * VS Code Copilot, Smithery.ai, Glama.ai, mcp.so, and PulseMCP.
 *
 * Startup and tool/resource/prompt discovery work with zero API key so automated
 * MCP directory crawlers can inspect capabilities cleanly.
 */
import { createInterface } from "node:readline";
import {
  DEFAULT_API_BASE_URL,
  NiubiGEOClient,
  NiubiGEOError,
  normalizeLiveReport,
  parseTarget,
  sanitizePublicPayload,
} from "../sdk/index.js";
import { resolveRuntimeAuth } from "../cli/config.js";
import { BUILTIN_BENCHMARKS } from "./benchmarks.js";

export const MCP_SERVER_NAME = "niubigeo";
export const MCP_SERVER_VERSION = "1.1.1";

const SUPPORTED_PROTOCOL_VERSIONS = new Set(["2025-06-18", "2025-03-26", "2024-11-05"]);

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export interface McpServerOptions {
  apiKey?: string;
  apiBaseUrl?: string;
  input?: NodeJS.ReadableStream;
  output?: NodeJS.WritableStream;
}

interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: {
    title?: string;
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
  };
}

export const MCP_TOOLS: ToolDefinition[] = [
  {
    name: "niubigeo_get_benchmark_case",
    description:
      "Inspect real archived multi-AI search visibility benchmark audits (19 flagship SaaS & developer brands including PostHog, Vercel, Supabase, Cloudflare, Linear, Figma). Requires no API key.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Optional brand name, domain (e.g. 'posthog.com'), or case ID (e.g. 'R04'). Omit to list all 19 archived cases.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Get Built-In AI Visibility Benchmark",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "niubigeo_get_account",
    description:
      "Check authenticated NiubiGEO developer account status, active plan, remaining credits, and recent usage summary (GET /v1/me & /v1/usage).",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: {
      title: "Get NiubiGEO Account & Credits",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: "niubigeo_profile_brand",
    description:
      "Extract structured brand positioning, product category, buyer ICP, and search context from an enterprise website domain or GitHub owner/repo (POST /v1/context/profile).",
    inputSchema: {
      type: "object",
      properties: {
        target: {
          type: "string",
          description: "Enterprise domain (e.g. 'posthog.com'), URL, or GitHub repository ('owner/repo').",
        },
        language: {
          type: "string",
          description: "Optional query language code (e.g. 'en', 'zh-CN').",
        },
        region: {
          type: "string",
          description: "Optional target market region (e.g. 'US', 'CN', 'EU').",
        },
      },
      required: ["target"],
      additionalProperties: false,
    },
    annotations: {
      title: "Profile Brand or GitHub Repo Context",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  {
    name: "niubigeo_diagnose_visibility",
    description:
      "Run or fetch a live multi-AI search visibility diagnosis across ChatGPT, Perplexity, Claude, Gemini, DeepSeek, Doubao, Kimi, Qwen, and Tencent Yuanbao. Returns mention rate, recommendation rate, top-pick rate, competitor rankings, and verified third-party citation URLs.",
    inputSchema: {
      type: "object",
      properties: {
        target: {
          type: "string",
          description: "Enterprise domain (e.g. 'posthog.com') or GitHub repository ('Albert-Weasker/niubigeo').",
        },
        run_id: {
          type: "string",
          description: "Optional existing completed run_id to fetch without starting a new diagnosis.",
        },
        platforms: {
          type: "array",
          items: { type: "string" },
          description: "Optional AI engine slugs (e.g. ['chatgpt', 'perplexity', 'claude', 'gemini', 'deepseek']).",
        },
        max_credits: {
          type: "number",
          description: "Optional credit budget cap for this diagnosis run.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Diagnose Multi-AI Visibility",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  {
    name: "niubigeo_get_citation_gaps",
    description:
      "Inspect tracked competitors and exact third-party citation gaps showing which external websites, Reddit threads, and reviews AI models cite for competitors instead of your brand.",
    inputSchema: {
      type: "object",
      properties: {
        target: {
          type: "string",
          description: "Optional domain or brand_id to inspect the latest completed diagnosis gaps and competitor list.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Get Competitor & Citation Gaps",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: "niubigeo_audit_github_repo",
    description:
      "Audit an open-source GitHub repository for AI search discoverability, README entity clarity, and developer-citation readiness (POST /v1/audits/opensource-repo).",
    inputSchema: {
      type: "object",
      properties: {
        repo: {
          type: "string",
          description: "GitHub repository slug ('owner/repo') or full GitHub URL ('https://github.com/owner/repo').",
        },
        max_credits: {
          type: "number",
          description: "Optional credit budget cap.",
        },
      },
      required: ["repo"],
      additionalProperties: false,
    },
    annotations: {
      title: "Audit GitHub Repo AI Discoverability",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  {
    name: "niubigeo_discover_customers",
    description:
      "Find Your Customers: discover ICP-matched verified B2B buyer companies from an anchor domain or natural-language buyer criteria. Returns ICP analysis, hard-redacted lead preview, and valid-only unlock tiers (POST /v1/leads/discover).",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Anchor domain (e.g. 'posthog.com') or target buyer criteria (e.g. 'US Series A B2B SaaS developer tools').",
        },
        target_countries: {
          type: "array",
          items: { type: "string" },
          description: "Optional ISO country codes (e.g. ['US', 'GB', 'DE']).",
        },
        brand_domain: {
          type: "string",
          description: "Optional explicit anchor domain.",
        },
        locale: {
          type: "string",
          description: "Optional locale ('en' or 'zh-CN').",
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
    annotations: {
      title: "Discover Verified B2B Customers",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  {
    name: "niubigeo_unlock_customers",
    description:
      "Unlock verified B2B customer contacts from a Lead Finder preview order with valid-only credit billing and automatic refunds for invalid entries (POST /v1/leads/orders/{order_id}/unlock).",
    inputSchema: {
      type: "object",
      properties: {
        order_id: {
          type: "string",
          description: "Lead Finder preview order ID returned by niubigeo_discover_customers (e.g. 'lf_...').",
        },
        tier: {
          type: "string",
          enum: ["standard", "high"],
          description: "'standard' (5 cr/lead: verified website + public email + evidence) or 'high' (15 cr/lead: decision-maker depth).",
        },
        requested_count: {
          type: "number",
          description: "Number of verified leads to unlock (default: 25).",
        },
      },
      required: ["order_id"],
      additionalProperties: false,
    },
    annotations: {
      title: "Unlock Verified B2B Customer Leads",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: "niubigeo_list_customer_pool",
    description:
      "Query your unlocked B2B customer lead pool filtered by country, industry, outreach status, or search keyword (GET /v1/leads/pool).",
    inputSchema: {
      type: "object",
      properties: {
        search: { type: "string", description: "Optional search keyword matching company name, domain, or contact." },
        country: { type: "string", description: "Optional ISO country filter (e.g. 'US')." },
        industry: { type: "string", description: "Optional industry filter." },
        status: { type: "string", description: "Optional outreach status filter (e.g. 'not_contacted', 'sent')." },
        limit: { type: "number", description: "Max leads to return (default: 50)." },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "List Unlocked B2B Customer Pool",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: "niubigeo_generate_outreach_drafts",
    description:
      "Generate personalized 1v1 outreach icebreaker email drafts for unlocked B2B customer lead IDs (POST /v1/leads/drafts/generate).",
    inputSchema: {
      type: "object",
      properties: {
        lead_item_ids: {
          type: "array",
          items: { type: "number" },
          description: "Array of unlocked lead IDs from niubigeo_list_customer_pool.",
        },
        seller_pitch: {
          type: "string",
          description: "Concise value proposition or product pitch to tailor the 1v1 icebreaker.",
        },
        sender_name: {
          type: "string",
          description: "Optional sender display name.",
        },
        locale: {
          type: "string",
          description: "Optional email language ('en' or 'zh-CN').",
        },
      },
      required: ["lead_item_ids", "seller_pitch"],
      additionalProperties: false,
    },
    annotations: {
      title: "Generate 1v1 Outreach Email Drafts",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  {
    name: "niubigeo_run_geo_agent",
    description:
      "Run the hosted multi-step NiubiGEO Agent with a natural-language GEO goal and strict credit budget cap. Streams all agent steps via SSE and returns the final prioritized report.",
    inputSchema: {
      type: "object",
      properties: {
        goal: {
          type: "string",
          description: "Natural-language GEO task (e.g. 'Audit posthog.com citation gaps and prioritize 3 off-page actions').",
        },
        max_credits: {
          type: "number",
          description: "Maximum credit budget for the agent run (default: 30).",
        },
        max_steps: {
          type: "number",
          description: "Maximum reasoning/tool steps (default: 6).",
        },
      },
      required: ["goal"],
      additionalProperties: false,
    },
    annotations: {
      title: "Run Hosted GEO Agent",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
];

const MCP_RESOURCES = [
  {
    uri: "niubigeo://docs/quickstart",
    name: "NiubiGEO Official Quickstart & API Guide",
    description: "Architecture overview, supported 9 AI engines, and links to NiubiGEO Cloud, Platform API, and Global Real-Device Testing.",
    mimeType: "text/markdown",
  },
  {
    uri: "niubigeo://benchmarks/index",
    name: "NiubiGEO 19 Built-In Brand Benchmarks + 75-Brand Live Observatory",
    description: "Structured summary of all 19 archived multi-AI brand visibility audits and link to the live 75-brand observatory.",
    mimeType: "application/json",
  },
];

const MCP_PROMPTS = [
  {
    name: "audit-brand-geo",
    description: "Run a complete GEO visibility audit, identify top competing brands and third-party citation gaps, and recommend prioritized off-page actions.",
    arguments: [
      {
        name: "target",
        description: "Domain (e.g. posthog.com) or GitHub repo (owner/repo)",
        required: true,
      },
    ],
  },
  {
    name: "find-b2b-customers",
    description: "Discover ICP-matched verified B2B buyer companies from an anchor domain and prepare personalized 1v1 outreach icebreakers.",
    arguments: [
      {
        name: "domain",
        description: "Your company domain or buyer criteria",
        required: true,
      },
    ],
  },
];

function requireClient(opts: McpServerOptions): NiubiGEOClient {
  const auth = resolveRuntimeAuth({ key: opts.apiKey, apiUrl: opts.apiBaseUrl });
  if (!auth.apiKey) {
    throw new Error(
      "NIUBIGEO_API_KEY is not configured. Get an API key (ngk_live_...) at https://niubigeo.ai/platform?utm_source=mcp&utm_medium=error and pass it via NIUBIGEO_API_KEY env var or `niubigeo auth set <key>`."
    );
  }
  return new NiubiGEOClient({
    apiKey: auth.apiKey,
    baseUrl: auth.apiUrl || DEFAULT_API_BASE_URL,
  });
}

function asString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function asNumber(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

function asStringArray(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const items = v.map((x) => (typeof x === "string" ? x.trim() : "")).filter(Boolean);
  return items.length > 0 ? items : undefined;
}

function asNumberArray(v: unknown): number[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const items = v.filter((x): x is number => typeof x === "number" && Number.isInteger(x) && x > 0);
  return items.length > 0 ? items : undefined;
}

async function waitForRunCompletion(client: NiubiGEOClient, runId: string): Promise<void> {
  try {
    for await (const ev of client.streamRunEvents(runId)) {
      const eventName = (ev.event || "").toLowerCase();
      const status =
        ev.data && typeof ev.data === "object" && "status" in ev.data
          ? String((ev.data as Record<string, unknown>).status || "").toLowerCase()
          : "";
      if (eventName === "completed" || eventName === "done" || status === "completed" || status === "failed") {
        return;
      }
    }
  } catch {
    // Fallback to polling if SSE ends early or is not available
  }
  const deadline = Date.now() + 240_000;
  while (Date.now() < deadline) {
    const state = await client.getRun(runId);
    const status = String(state.status || "").toLowerCase();
    if (status === "completed" || status === "done" || status === "succeeded") return;
    if (status === "failed" || status === "error" || status === "cancelled") {
      throw new Error(`Diagnosis run ${runId} ended with status: ${status}`);
    }
    await new Promise((r) => setTimeout(r, 2500));
  }
  throw new Error(`Diagnosis run ${runId} timed out while waiting for completion`);
}

export async function executeMcpTool(
  name: string,
  rawArgs: Record<string, unknown>,
  opts: McpServerOptions = {}
): Promise<unknown> {
  if (name === "niubigeo_get_benchmark_case") {
    const q = asString(rawArgs.query).toLowerCase();
    if (!q) {
      return {
        total_builtin_cases: BUILTIN_BENCHMARKS.length,
        live_observatory_url: "https://niubigeo.ai/research?utm_source=mcp&utm_medium=benchmark_tool",
        cases: BUILTIN_BENCHMARKS,
      };
    }
    const matches = BUILTIN_BENCHMARKS.filter(
      (c) =>
        c.id.toLowerCase() === q ||
        c.domain.toLowerCase().includes(q) ||
        c.brandName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
    );
    return {
      query: q,
      matched: matches.length,
      cases: matches,
      live_observatory_url: "https://niubigeo.ai/research?utm_source=mcp&utm_medium=benchmark_tool",
    };
  }

  const client = requireClient(opts);

  switch (name) {
    case "niubigeo_get_account": {
      const [me, usage] = await Promise.all([client.getMe(), client.getUsage()]);
      return sanitizePublicPayload({ me, usage });
    }

    case "niubigeo_profile_brand": {
      const targetStr = asString(rawArgs.target);
      if (!targetStr) throw new Error("target is required (e.g. 'posthog.com' or 'owner/repo')");
      const parsed = parseTarget(targetStr);
      const profile = await client.extractContextProfile({
        target: {
          type: parsed.kind,
          url: parsed.url,
          brand_name: parsed.brandName,
        },
        language: asString(rawArgs.language) || undefined,
        region: asString(rawArgs.region) || undefined,
      });
      return sanitizePublicPayload(profile);
    }

    case "niubigeo_diagnose_visibility": {
      const existingRunId = asString(rawArgs.run_id);
      if (existingRunId) {
        const rawReport = await client.getRunReport(existingRunId);
        return normalizeLiveReport(rawReport, { target: asString(rawArgs.target) || existingRunId });
      }
      const targetStr = asString(rawArgs.target);
      if (!targetStr) throw new Error("Provide either target (domain or owner/repo) or run_id");
      const parsed = parseTarget(targetStr);
      const created = await client.createBrand({
        brand_name: parsed.brandName,
        domain: parsed.domain,
      });
      const brandId = created.brand?.brand_id;
      if (!brandId) throw new Error("Gateway did not return brand_id");
      const run = await client.createRun({
        brand_id: brandId,
        platforms: asStringArray(rawArgs.platforms),
        max_credits: asNumber(rawArgs.max_credits),
      });
      await waitForRunCompletion(client, run.run_id);
      const rawReport = await client.getRunReport(run.run_id);
      return {
        run_id: run.run_id,
        brand_id: brandId,
        report: normalizeLiveReport(rawReport, { target: parsed.domain, brandName: parsed.brandName }),
      };
    }

    case "niubigeo_get_citation_gaps": {
      const targetStr = asString(rawArgs.target);
      const competitors = await client.listCompetitors();
      if (!targetStr) {
        return sanitizePublicPayload({
          competitors,
          tip: "Pass target (domain or brand_id) to also fetch latest third-party citation URLs from completed runs.",
        });
      }
      const brandsRes = await client.listBrands();
      const needle = targetStr.toLowerCase();
      const matchedBrand = brandsRes.brands.find(
        (b) =>
          b.brand_id.toLowerCase() === needle ||
          (b.root_domain || "").toLowerCase().includes(needle) ||
          b.brand_name.toLowerCase().includes(needle)
      );
      if (!matchedBrand) {
        return sanitizePublicPayload({
          target: targetStr,
          matched_brand: null,
          competitors,
          tip: "No completed run found for this target yet. Call niubigeo_diagnose_visibility first.",
        });
      }
      const runs = await client.listRuns({ brand_id: matchedBrand.brand_id, limit: 5 });
      const latestCompleted = runs.runs.find((r) => String(r.status || "").toLowerCase() === "completed") || runs.runs[0];
      const report = latestCompleted
        ? normalizeLiveReport(await client.getRunReport(latestCompleted.run_id), {
            target: matchedBrand.root_domain,
            brandName: matchedBrand.brand_name,
          })
        : null;
      return sanitizePublicPayload({
        brand: matchedBrand,
        competitors: report?.competitors ?? [],
        third_party_citations: report?.citations ?? [],
        tracked_competitors: competitors,
      });
    }

    case "niubigeo_audit_github_repo": {
      const repoInput = asString(rawArgs.repo);
      if (!repoInput) throw new Error("repo is required (e.g. 'Albert-Weasker/niubigeo')");
      const repoUrl = repoInput.startsWith("http") ? repoInput : `https://github.com/${repoInput.replace(/^\/+/, "")}`;
      const res = await client.auditOpenSourceRepo({
        repo_url: repoUrl,
        max_credits: asNumber(rawArgs.max_credits),
      });
      return sanitizePublicPayload(res);
    }

    case "niubigeo_discover_customers": {
      const query = asString(rawArgs.query);
      if (!query) throw new Error("query is required (domain or target buyer criteria)");
      const res = await client.discoverLeads({
        query,
        brand_domain: asString(rawArgs.brand_domain) || undefined,
        target_countries: asStringArray(rawArgs.target_countries),
        locale: asString(rawArgs.locale) || "en",
      });
      return sanitizePublicPayload(res);
    }

    case "niubigeo_unlock_customers": {
      const orderId = asString(rawArgs.order_id);
      if (!orderId) throw new Error("order_id is required");
      const tierRaw = asString(rawArgs.tier);
      const tier = tierRaw === "high" ? "high" : "standard";
      const res = await client.unlockLeadOrder(orderId, {
        tier,
        requested_count: asNumber(rawArgs.requested_count) ?? 25,
      });
      return sanitizePublicPayload(res);
    }

    case "niubigeo_list_customer_pool": {
      const res = await client.listLeadPool({
        search: asString(rawArgs.search) || undefined,
        country: asString(rawArgs.country) || undefined,
        industry: asString(rawArgs.industry) || undefined,
        status: asString(rawArgs.status) || undefined,
        limit: asNumber(rawArgs.limit) ?? 50,
      });
      return sanitizePublicPayload(res);
    }

    case "niubigeo_generate_outreach_drafts": {
      const ids = asNumberArray(rawArgs.lead_item_ids);
      const pitch = asString(rawArgs.seller_pitch);
      if (!ids || ids.length === 0) throw new Error("lead_item_ids must be a non-empty array of integer lead IDs");
      if (!pitch) throw new Error("seller_pitch is required");
      const res = await client.generateLeadDrafts({
        lead_item_ids: ids,
        seller_pitch: pitch,
        sender_name: asString(rawArgs.sender_name) || undefined,
        locale: asString(rawArgs.locale) || "en",
      });
      return sanitizePublicPayload(res);
    }

    case "niubigeo_run_geo_agent": {
      const goal = asString(rawArgs.goal);
      if (!goal) throw new Error("goal is required");
      const run = await client.createAgentRun({
        goal,
        max_credits: asNumber(rawArgs.max_credits) ?? 30,
        max_steps: asNumber(rawArgs.max_steps) ?? 6,
      });
      const events: Array<{ event: string; data: unknown }> = [];
      for await (const ev of client.streamAgentEvents(run.agent_run_id)) {
        events.push({ event: ev.event, data: ev.data });
      }
      const finalState = await client.getAgentRun(run.agent_run_id).catch(() => run);
      return sanitizePublicPayload({
        agent_run_id: run.agent_run_id,
        status: finalState.status,
        credits_used: finalState.credits_used,
        final_report: finalState.final_report ?? finalState.summary,
        steps_recorded: events.length,
        events,
      });
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

export async function handleJsonRpcMessage(
  msg: JsonRpcRequest,
  opts: McpServerOptions = {}
): Promise<JsonRpcResponse | null> {
  const method = msg.method || "";
  const id = msg.id !== undefined ? msg.id : null;

  // JSON-RPC notifications have no id and expect no response
  if (msg.id === undefined && method.startsWith("notifications/")) {
    return null;
  }

  try {
    switch (method) {
      case "initialize": {
        const requestedVersion =
          msg.params && typeof msg.params.protocolVersion === "string"
            ? msg.params.protocolVersion
            : "2024-11-05";
        const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requestedVersion)
          ? requestedVersion
          : "2024-11-05";
        return {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion,
            capabilities: {
              tools: { listChanged: false },
              resources: { subscribe: false, listChanged: false },
              prompts: { listChanged: false },
            },
            serverInfo: {
              name: MCP_SERVER_NAME,
              version: MCP_SERVER_VERSION,
            },
            instructions:
              "NiubiGEO Official MCP Server — Audit brand & GitHub repo AI search visibility across ChatGPT, Perplexity, Claude, Gemini, DeepSeek, Doubao, Kimi, Qwen, and Tencent Yuanbao; trace third-party citation gaps; discover verified B2B customers and draft 1v1 outreach. Get an API key at https://niubigeo.ai/platform or call niubigeo_get_benchmark_case with no API key.",
          },
        };
      }

      case "ping":
        return { jsonrpc: "2.0", id, result: {} };

      case "tools/list":
        return {
          jsonrpc: "2.0",
          id,
          result: { tools: MCP_TOOLS },
        };

      case "tools/call": {
        const params = msg.params || {};
        const toolName = asString(params.name);
        const toolArgs =
          params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments)
            ? (params.arguments as Record<string, unknown>)
            : {};
        if (!toolName) {
          return {
            jsonrpc: "2.0",
            id,
            error: { code: -32602, message: "Missing required parameter: name" },
          };
        }
        try {
          const data = await executeMcpTool(toolName, toolArgs, opts);
          return {
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
              isError: false,
            },
          };
        } catch (err) {
          const errMsg =
            err instanceof NiubiGEOError
              ? `${err.message} (status=${err.status}, code=${err.code})`
              : err instanceof Error
                ? err.message
                : String(err);
          return {
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: JSON.stringify({ error: errMsg }, null, 2) }],
              isError: true,
            },
          };
        }
      }

      case "resources/list":
        return {
          jsonrpc: "2.0",
          id,
          result: { resources: MCP_RESOURCES },
        };

      case "resources/read": {
        const uri = asString(msg.params?.uri);
        if (uri === "niubigeo://docs/quickstart") {
          const text = [
            "# NiubiGEO Official MCP Server",
            "",
            "**No Black-Box GEO. Own the Raw Citation Evidence.**",
            "",
            "- Website & Cloud Workspace: https://niubigeo.ai?utm_source=mcp&utm_medium=resource",
            "- Developer API Key (`ngk_live_...`): https://niubigeo.ai/platform?utm_source=mcp&utm_medium=resource",
            "- API Documentation: https://niubigeo.ai/platform/docs?utm_source=mcp&utm_medium=resource",
            "- 75-Brand Live AI Visibility Benchmarks: https://niubigeo.ai/research?utm_source=mcp&utm_medium=resource",
            "- Global Real-Device AI Testing & Citation Execution: https://niubigeo.ai/pricing?utm_source=mcp&utm_medium=resource",
            "",
            "## Supported AI Engines",
            "ChatGPT · Perplexity · Claude · Gemini · DeepSeek · Doubao (豆包) · Kimi · Qwen (通义千问) · Tencent Yuanbao (腾讯元宝)",
          ].join("\n");
          return {
            jsonrpc: "2.0",
            id,
            result: {
              contents: [{ uri, mimeType: "text/markdown", text }],
            },
          };
        }
        if (uri === "niubigeo://benchmarks/index") {
          return {
            jsonrpc: "2.0",
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: "application/json",
                  text: JSON.stringify(
                    {
                      live_observatory_url: "https://niubigeo.ai/research?utm_source=mcp&utm_medium=resource",
                      builtin_cases: BUILTIN_BENCHMARKS,
                    },
                    null,
                    2
                  ),
                },
              ],
            },
          };
        }
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: `Unknown resource URI: ${uri}` },
        };
      }

      case "prompts/list":
        return {
          jsonrpc: "2.0",
          id,
          result: { prompts: MCP_PROMPTS },
        };

      case "prompts/get": {
        const promptName = asString(msg.params?.name);
        const promptArgs =
          msg.params?.arguments && typeof msg.params.arguments === "object"
            ? (msg.params.arguments as Record<string, unknown>)
            : {};
        if (promptName === "audit-brand-geo") {
          const target = asString(promptArgs.target) || "posthog.com";
          return {
            jsonrpc: "2.0",
            id,
            result: {
              description: `Run a complete GEO visibility and citation gap audit for ${target}`,
              messages: [
                {
                  role: "user",
                  content: {
                    type: "text",
                    text: `Audit AI search visibility for "${target}" using NiubiGEO MCP tools: 1) Call niubigeo_profile_brand, 2) Call niubigeo_diagnose_visibility (or niubigeo_get_citation_gaps if a run already exists), 3) Summarize mention rate, recommendation rate, top-pick rate, top competing brands, and the exact third-party URLs to target first.`,
                  },
                },
              ],
            },
          };
        }
        if (promptName === "find-b2b-customers") {
          const domain = asString(promptArgs.domain) || "posthog.com";
          return {
            jsonrpc: "2.0",
            id,
            result: {
              description: `Find ICP-matched B2B buyers for ${domain} and prepare 1v1 outreach`,
              messages: [
                {
                  role: "user",
                  content: {
                    type: "text",
                    text: `Use niubigeo_discover_customers with query="${domain}" to analyze ICP and inspect the matched B2B buyer preview, present the top candidate profiles and credit unlock tiers, and ask before unlocking contacts or generating 1v1 drafts.`,
                  },
                },
              ],
            },
          };
        }
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: `Unknown prompt: ${promptName}` },
        };
      }

      default:
        if (msg.id === undefined) return null;
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Method not found: ${method}` },
        };
    }
  } catch (err) {
    return {
      jsonrpc: "2.0",
      id,
      error: {
        code: -32603,
        message: err instanceof Error ? err.message : String(err),
      },
    };
  }
}

export async function startStdioMcpServer(opts: McpServerOptions = {}): Promise<void> {
  const input = opts.input ?? process.stdin;
  const output = opts.output ?? process.stdout;

  const writeResponse = (resp: JsonRpcResponse) => {
    output.write(`${JSON.stringify(resp)}\n`);
  };

  const rl = createInterface({ input, crlfDelay: Infinity });
  const pending: Promise<void>[] = [];

  for await (const rawLine of rl) {
    const line = rawLine.trim();
    if (!line) continue;
    // Ignore optional LSP-style Content-Length headers if sent by legacy clients
    if (/^content-length:/i.test(line) || /^content-type:/i.test(line)) continue;

    let parsed: JsonRpcRequest;
    try {
      parsed = JSON.parse(line) as JsonRpcRequest;
    } catch {
      writeResponse({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error: invalid JSON" },
      });
      continue;
    }

    const task = handleJsonRpcMessage(parsed, opts).then((resp) => {
      if (resp) writeResponse(resp);
    });
    pending.push(task);
  }

  await Promise.all(pending);
}
