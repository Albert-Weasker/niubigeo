import { NiubiGEOClient, parseTarget } from "../../sdk/index.js";
import {
  ansi,
  flagBool,
  flagList,
  flagNum,
  flagStr,
  printJson,
  readStdinJson,
  type ParsedArgs,
} from "../io.js";

export async function handleContextCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const sub = args.positionals[0];
  const stdin = await readStdinJson<Record<string, unknown>>();
  const maxCredits = flagNum(args.flags, "max-credits");

  if (sub === "profile") {
    const rawTarget = args.positionals[1] || flagStr(args.flags, "url", "target");
    const desc = flagStr(args.flags, "description");
    if (!rawTarget && !desc) {
      throw new Error("Usage: niubigeo context profile <domain|owner/repo> [--language ...] [--region ...] [--json]");
    }
    const targetPayload = rawTarget
      ? (() => {
          const p = parseTarget(rawTarget);
          return { type: p.kind, url: p.url, brand_name: flagStr(args.flags, "brand-name") || p.brandName };
        })()
      : { type: "description" as const, description: desc, brand_name: flagStr(args.flags, "brand-name") };

    const res = await client.extractContextProfile({
      target: targetPayload,
      language: flagStr(args.flags, "language"),
      region: flagStr(args.flags, "region"),
      force_refresh: flagBool(args.flags, "force-refresh"),
      max_credits: maxCredits,
    });
    printJson(res);
    return 0;
  }

  if (sub === "prompts") {
    const mode = flagStr(args.flags, "mode") === "validate" ? "validate" : "generate";
    const contextId = flagStr(args.flags, "context-id") || (stdin?.context_id ? String(stdin.context_id) : undefined);
    const brandId = flagStr(args.flags, "brand-id", "brand") || (stdin?.brand_id ? String(stdin.brand_id) : undefined);
    const customPrompts = flagList(args.flags, "prompt", "prompts");
    const res = await client.contextPrompts({
      mode,
      context_id: contextId,
      brand_id: brandId,
      profile: !contextId && stdin?.profile ? (stdin.profile as Record<string, unknown>) : undefined,
      custom_prompts: customPrompts.length > 0 ? customPrompts : undefined,
      count: flagNum(args.flags, "count") ?? 8,
      language: flagStr(args.flags, "language"),
      region: flagStr(args.flags, "region"),
      priority_keywords: flagList(args.flags, "keywords"),
      force_refresh: flagBool(args.flags, "force-refresh"),
      max_credits: maxCredits,
    });
    printJson(res);
    return 0;
  }

  throw new Error(`Unknown context subcommand: ${sub ?? "(none)"}. Use: profile | prompts`);
}

export async function handleProbeCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const stdin = await readStdinJson<Record<string, unknown>>();
  const platforms = flagList(args.flags, "platforms", "models");
  const promptsFromFlags = flagList(args.flags, "prompt", "prompts");
  const promptSetId = flagStr(args.flags, "prompt-set-id") || (stdin?.prompt_set_id ? String(stdin.prompt_set_id) : undefined);
  const stdinPrompts = Array.isArray(stdin?.prompts) ? (stdin.prompts as Array<string | Record<string, unknown>>) : undefined;
  const prompts = promptsFromFlags.length > 0 ? promptsFromFlags : stdinPrompts;

  if (flagBool(args.flags, "estimate")) {
    const est = await client.estimateProbe({
      platforms: platforms.length > 0 ? platforms : undefined,
      prompt_count: flagNum(args.flags, "count") ?? prompts?.length ?? 5,
    });
    printJson(est);
    return 0;
  }

  const created = await client.createProbe({
    prompt_set_id: promptSetId,
    prompts,
    platforms: platforms.length > 0 ? platforms : undefined,
    language: flagStr(args.flags, "language"),
    region: flagStr(args.flags, "region"),
    max_credits: flagNum(args.flags, "max-credits"),
  });

  const probeId = String(created.probe_id ?? "");
  const stream = flagBool(args.flags, "stream");
  const json = flagBool(args.flags, "json");

  if (stream && probeId) {
    for await (const ev of client.streamProbeEvents(probeId)) {
      if (json) {
        process.stderr.write(JSON.stringify(ev) + "\n");
      } else {
        process.stderr.write(`${ansi.dim(`[${ev.event}]`)} ${JSON.stringify(ev.data)}\n`);
      }
      if (ev.event === "completed" || ev.event === "failed" || ev.event === "done") break;
    }
    const finalProbe = await client.getProbe(probeId);
    printJson(finalProbe);
    return 0;
  }

  printJson(created);
  return 0;
}

export async function handleCitationsCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const sub = args.positionals[0] || "clean";
  if (sub !== "clean") throw new Error("Usage: niubigeo citations clean [--probe-id <id>] [--urls u1,u2]");
  const stdin = await readStdinJson<Record<string, unknown>>();
  const urls = flagList(args.flags, "urls", "url");
  const res = await client.cleanCitations({
    urls: urls.length > 0 ? urls : Array.isArray(stdin?.urls) ? (stdin.urls as string[]) : undefined,
    probe_id: flagStr(args.flags, "probe-id") || (stdin?.probe_id ? String(stdin.probe_id) : undefined),
    context_id: flagStr(args.flags, "context-id") || (stdin?.context_id ? String(stdin.context_id) : undefined),
    brand_id: flagStr(args.flags, "brand-id", "brand"),
    own_brand_name: flagStr(args.flags, "brand-name"),
    own_domain: flagStr(args.flags, "domain"),
    max_credits: flagNum(args.flags, "max-credits"),
  });
  printJson(res);
  return 0;
}

export async function handleAnalyzeCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const stdin = await readStdinJson<Record<string, unknown>>();
  const res = await client.createAnalysis({
    brand_name: flagStr(args.flags, "brand-name") || (stdin?.brand_name ? String(stdin.brand_name) : undefined),
    brand_domain: flagStr(args.flags, "domain") || (stdin?.brand_domain ? String(stdin.brand_domain) : undefined),
    probe_id: flagStr(args.flags, "probe-id") || (stdin?.probe_id ? String(stdin.probe_id) : undefined),
    context_id: flagStr(args.flags, "context-id") || (stdin?.context_id ? String(stdin.context_id) : undefined),
    brand_id: flagStr(args.flags, "brand-id", "brand"),
    samples: Array.isArray(stdin?.samples) ? (stdin.samples as Array<Record<string, unknown>>) : undefined,
    language: flagStr(args.flags, "language"),
    max_credits: flagNum(args.flags, "max-credits"),
  });
  printJson(res);
  return 0;
}

export async function handleAttributionCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const stdin = await readStdinJson<Record<string, unknown>>();
  const res = await client.attributeCompetitor({
    brand_id: flagStr(args.flags, "brand-id", "brand") || (stdin?.brand_id ? String(stdin.brand_id) : undefined),
    competitor_id: flagStr(args.flags, "competitor-id", "competitor"),
    analysis_id: flagStr(args.flags, "analysis-id") || (stdin?.analysis_id ? String(stdin.analysis_id) : undefined),
    context_id: flagStr(args.flags, "context-id") || (stdin?.context_id ? String(stdin.context_id) : undefined),
    own_brand_name: flagStr(args.flags, "brand-name"),
    own_brand_domain: flagStr(args.flags, "domain"),
    competitor_name: flagStr(args.flags, "competitor-name", "vs"),
    competitor_domain: flagStr(args.flags, "competitor-domain"),
    force_refresh: flagBool(args.flags, "force-refresh"),
    max_credits: flagNum(args.flags, "max-credits"),
  });
  printJson(res);
  return 0;
}

export async function handleGrowthAtomicCommand(
  cmd: "plans" | "media" | "audiences" | "audit-repo" | "compare",
  client: NiubiGEOClient,
  args: ParsedArgs
): Promise<number> {
  const stdin = await readStdinJson<Record<string, unknown>>();
  const maxCredits = flagNum(args.flags, "max-credits");

  if (cmd === "plans") {
    const res = await client.matchPlans({
      brand_id: flagStr(args.flags, "brand-id", "brand") || (stdin?.brand_id ? String(stdin.brand_id) : undefined),
      competitor_id: flagStr(args.flags, "competitor-id", "competitor"),
      attribution_id: flagStr(args.flags, "attribution-id") || (stdin?.attribution_id ? String(stdin.attribution_id) : undefined),
      analysis_id: flagStr(args.flags, "analysis-id") || (stdin?.analysis_id ? String(stdin.analysis_id) : undefined),
      context_id: flagStr(args.flags, "context-id") || (stdin?.context_id ? String(stdin.context_id) : undefined),
      own_brand_name: flagStr(args.flags, "brand-name"),
      own_brand_domain: flagStr(args.flags, "domain"),
      industry: flagStr(args.flags, "industry"),
      keywords: flagList(args.flags, "keywords"),
      budget_tier: flagStr(args.flags, "budget-tier"),
      max_credits: maxCredits,
    });
    printJson(res);
    return 0;
  }

  if (cmd === "media") {
    const res = await client.matchMedia({
      brand_id: flagStr(args.flags, "brand-id", "brand"),
      context_id: flagStr(args.flags, "context-id") || (stdin?.context_id ? String(stdin.context_id) : undefined),
      analysis_id: flagStr(args.flags, "analysis-id") || (stdin?.analysis_id ? String(stdin.analysis_id) : undefined),
      brand_domain: flagStr(args.flags, "domain"),
      industry: flagStr(args.flags, "industry"),
      keywords: flagList(args.flags, "keywords"),
      batch_size: flagNum(args.flags, "limit", "batch-size"),
      budget_tier: flagStr(args.flags, "budget-tier"),
      max_credits: maxCredits,
    });
    printJson(res);
    return 0;
  }

  if (cmd === "audiences") {
    const res = await client.matchAudiences({
      brand_id: flagStr(args.flags, "brand-id", "brand"),
      context_id: flagStr(args.flags, "context-id") || (stdin?.context_id ? String(stdin.context_id) : undefined),
      brand_name: flagStr(args.flags, "brand-name"),
      brand_domain: flagStr(args.flags, "domain"),
      industry: flagStr(args.flags, "industry"),
      description: flagStr(args.flags, "description"),
      keywords: flagList(args.flags, "keywords"),
      language: flagStr(args.flags, "language"),
      force_refresh: flagBool(args.flags, "force-refresh"),
      max_credits: maxCredits,
    });
    printJson(res);
    return 0;
  }

  if (cmd === "audit-repo") {
    const raw = args.positionals[0] || flagStr(args.flags, "repo", "url");
    if (!raw) throw new Error("Usage: niubigeo audit-repo <owner/repo|https://github.com/owner/repo>");
    const parsed = parseTarget(raw);
    const res = await client.auditOpenSourceRepo({
      repo_url: parsed.url,
      max_credits: maxCredits,
    });
    printJson(res);
    return 0;
  }

  // compare
  const res = await client.compareRuns({
    baseline_run_id: flagStr(args.flags, "baseline-run", "from"),
    current_run_id: flagStr(args.flags, "current-run", "to"),
    baseline_analysis_id: flagStr(args.flags, "baseline-analysis"),
    current_analysis_id: flagStr(args.flags, "current-analysis"),
    max_credits: maxCredits,
  });
  printJson(res);
  return 0;
}
