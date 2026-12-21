import { NiubiGEOClient, type AnalyticsPeriod, type UsageTrack } from "../../sdk/index.js";
import {
  ansi,
  flagBool,
  flagList,
  flagNum,
  flagStr,
  printJson,
  renderTable,
  type ParsedArgs,
} from "../io.js";

function parsePeriod(raw?: string): AnalyticsPeriod {
  if (raw === "daily" || raw === "weekly" || raw === "monthly" || raw === "yearly") return raw;
  return "monthly";
}

export async function handleUsageCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const json = flagBool(args.flags, "json");
  const period = parsePeriod(flagStr(args.flags, "period"));
  const [me, ledger] = await Promise.all([
    client.getMe(),
    client.getUsageLedger({ period, limit: flagNum(args.flags, "limit") ?? 20 }),
  ]);

  if (json) {
    printJson({ me, ledger: ledger.ledger });
    return 0;
  }

  process.stdout.write(`${ansi.bold(me.workspace.name)} · Tier ${me.usage_tier}\n`);
  process.stdout.write(
    `Available: ${ansi.green(me.credits.available.toLocaleString())} credits  ·  Held: ${me.credits.held}  ·  Balance: ${me.credits.balance.toLocaleString()}\n\n`
  );
  if (ledger.ledger.length > 0) {
    process.stdout.write(
      renderTable(
        ["Time", "Kind", "Stage", "Delta", "Balance"],
        ledger.ledger.map((row) => [
          row.created_at.slice(0, 19).replace("T", " "),
          row.kind,
          row.stage || "—",
          row.delta > 0 ? `+${row.delta}` : String(row.delta),
          row.balance_after !== undefined ? String(row.balance_after) : "—",
        ])
      ) + "\n"
    );
  } else {
    process.stdout.write(`${ansi.dim("No credit ledger entries in this period.")}\n`);
  }
  return 0;
}

export async function handleAnalyticsCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const json = flagBool(args.flags, "json");
  const period = parsePeriod(flagStr(args.flags, "period"));
  const rawTrack = flagStr(args.flags, "track");
  const track: UsageTrack = rawTrack === "api" || rawTrack === "agent" ? rawTrack : "all";

  const data = await client.getUsageAnalytics({ period, track });
  if (json) {
    printJson(data);
    return 0;
  }

  const ov = data.overview;
  process.stdout.write(`${ansi.bold(`Usage Analytics (${period} · ${track})`)}\n\n`);
  process.stdout.write(
    renderTable(
      ["Metric", "Current", "Detail"],
      [
        ["API Credits", String(ov.api_spend.credits), `prev: ${ov.api_spend.prev_credits}`],
        ["Agent Credits", String(ov.agent_spend.credits), `prev: ${ov.agent_spend.prev_credits}`],
        ["Total Calls / Runs", String(ov.requests.total), `API ${ov.requests.api_requests} · Agent ${ov.requests.agent_runs} · ${ov.requests.success_rate}% ok`],
        ["Cache Hit Rate", `${ov.cache_hit_rate.rate}%`, `${ov.cache_hit_rate.hits}/${ov.cache_hit_rate.eligible} free hits`],
        ["Avg Credits / Call", `API ${ov.avg_cost.api_avg_credits}`, `Agent ${ov.avg_cost.agent_avg_credits}`],
      ]
    ) + "\n"
  );
  return 0;
}

export async function handleLogsCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const json = flagBool(args.flags, "json");
  const track = flagStr(args.flags, "track") === "agent" ? "agent" : "api";
  const period = parsePeriod(flagStr(args.flags, "period"));
  const limit = flagNum(args.flags, "limit") ?? 25;

  if (track === "agent") {
    const res = await client.listAgentRuns({ period, limit });
    if (json) {
      printJson(res);
      return 0;
    }
    process.stdout.write(
      renderTable(
        ["Time", "Run ID", "Status", "Steps", "Credits", "Goal"],
        (res.runs ?? []).map((r) => [
          String(r.created_at ?? "").slice(0, 19).replace("T", " "),
          String(r.agent_run_id ?? r.id ?? "").slice(0, 12),
          r.status,
          String(r.steps_completed ?? 0),
          String(r.credits_charged ?? 0),
          (r.goal || "").slice(0, 48),
        ])
      ) + "\n"
    );
    return 0;
  }

  const res = await client.getUsageLogs({
    period,
    stage: flagStr(args.flags, "stage"),
    limit,
  });
  if (json) {
    printJson(res);
    return 0;
  }
  process.stdout.write(
    renderTable(
      ["Time", "Method", "Route", "Status", "Credits", "Latency"],
      (res.logs ?? []).map((l) => [
        String(l.created_at ?? "").slice(0, 19).replace("T", " "),
        l.method,
        l.route,
        String(l.status_code),
        String(l.credits_settled ?? 0),
        l.latency_ms !== undefined ? `${l.latency_ms}ms` : "—",
      ])
    ) + "\n"
  );
  return 0;
}

export async function handleMonitoringCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const sub = args.positionals[0] || "list";
  const json = flagBool(args.flags, "json");

  if (sub === "list") {
    const brandId = args.positionals[1] || flagStr(args.flags, "brand", "brand-id");
    if (!brandId) throw new Error("Usage: niubigeo monitoring list <brand_id>");
    const res = await client.getBrandMonitoring(brandId);
    printJson(res);
    return 0;
  }
  if (sub === "create") {
    const brandId = flagStr(args.flags, "brand", "brand-id");
    if (!brandId) throw new Error("Usage: niubigeo monitoring create --brand <brand_id> --title <name>");
    const res = await client.createBaseline({
      target_type: "brand",
      brand_id: brandId,
      baseline_title: flagStr(args.flags, "title") || "Baseline",
      pinned_ai_platforms: flagList(args.flags, "platforms", "models"),
      max_credits: flagNum(args.flags, "max-credits"),
    });
    printJson(res);
    return 0;
  }
  if (sub === "snapshot") {
    const baselineId = args.positionals[1] || flagStr(args.flags, "baseline", "baseline-id");
    if (!baselineId) throw new Error("Usage: niubigeo monitoring snapshot <baseline_id>");
    const res = await client.triggerSnapshot(baselineId, { max_credits: flagNum(args.flags, "max-credits") });
    if (json) printJson(res);
    else process.stdout.write(`Triggered monitoring snapshot on baseline ${baselineId}.\n`);
    return 0;
  }
  if (sub === "diff") {
    const baselineId = args.positionals[1] || flagStr(args.flags, "baseline", "baseline-id");
    if (!baselineId) throw new Error("Usage: niubigeo monitoring diff <baseline_id> [--from 1] [--to 2]");
    const res = await client.diffBaseline(baselineId, {
      from_seq: flagNum(args.flags, "from"),
      to_seq: flagNum(args.flags, "to"),
    });
    printJson(res);
    return 0;
  }
  throw new Error(`Unknown monitoring subcommand: ${sub}. Use: list | create | snapshot | diff`);
}

export async function handleWebhooksCommand(client: NiubiGEOClient, args: ParsedArgs): Promise<number> {
  const sub = args.positionals[0] || "list";
  const json = flagBool(args.flags, "json");

  if (sub === "list") {
    const res = await client.listWebhooks();
    if (json) {
      printJson(res);
      return 0;
    }
    const endpoints = res.endpoints ?? [];
    if (endpoints.length === 0) {
      process.stdout.write("No webhook endpoints configured.\n");
      return 0;
    }
    process.stdout.write(
      renderTable(
        ["ID", "Active", "URL", "Events"],
        endpoints.map((e) => [
          String(e.id ?? e.endpoint_id ?? ""),
          e.active ? "yes" : "no",
          e.url,
          (e.events ?? []).join(", "),
        ])
      ) + "\n"
    );
    return 0;
  }
  if (sub === "create") {
    const url = args.positionals[1] || flagStr(args.flags, "url");
    const events = flagList(args.flags, "events", "event");
    if (!url || events.length === 0) {
      throw new Error("Usage: niubigeo webhooks create <https://...> --events run.completed,agent.completed");
    }
    const res = await client.createWebhook({ url, events, description: flagStr(args.flags, "description") });
    printJson(res);
    return 0;
  }
  if (sub === "rotate") {
    const id = args.positionals[1];
    if (!id) throw new Error("Usage: niubigeo webhooks rotate <endpoint_id>");
    printJson(await client.rotateWebhookSecret(id));
    return 0;
  }
  if (sub === "test") {
    const id = args.positionals[1];
    if (!id) throw new Error("Usage: niubigeo webhooks test <endpoint_id>");
    printJson(await client.testWebhook(id));
    return 0;
  }
  if (sub === "deliveries") {
    const id = args.positionals[1];
    if (!id) throw new Error("Usage: niubigeo webhooks deliveries <endpoint_id>");
    printJson(await client.listWebhookDeliveries(id, flagNum(args.flags, "limit") ?? 25));
    return 0;
  }
  if (sub === "delete") {
    const id = args.positionals[1];
    if (!id) throw new Error("Usage: niubigeo webhooks delete <endpoint_id>");
    printJson(await client.deleteWebhook(id));
    return 0;
  }
  throw new Error(`Unknown webhooks subcommand: ${sub}. Use: list | create | rotate | test | deliveries | delete`);
}
