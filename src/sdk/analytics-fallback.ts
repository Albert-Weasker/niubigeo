import type {
  AgentRun,
  AnalyticsPeriod,
  CreditLedgerEntry,
  UsageAnalyticsResponse,
  UsageLogEntry,
  UsageTimeseriesBucket,
  UsageTrack,
} from "./types.js";

function bucketCountForPeriod(period: AnalyticsPeriod): { count: number; stepMs: number; unit: string } {
  switch (period) {
    case "daily":
      return { count: 24, stepMs: 60 * 60 * 1000, unit: "hour" };
    case "weekly":
      return { count: 7, stepMs: 24 * 60 * 60 * 1000, unit: "day" };
    case "yearly":
      return { count: 12, stepMs: 30 * 24 * 60 * 60 * 1000, unit: "month" };
    case "monthly":
    default:
      return { count: 30, stepMs: 24 * 60 * 60 * 1000, unit: "day" };
  }
}

function formatBucketLabel(date: Date, unit: string): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  if (unit === "hour") return `${pad(date.getHours())}:00`;
  if (unit === "month") return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function aggregateAnalyticsFallback(params: {
  period: AnalyticsPeriod;
  track: UsageTrack;
  logs: UsageLogEntry[];
  agentRuns: AgentRun[];
  ledger: CreditLedgerEntry[];
  now?: Date;
}): UsageAnalyticsResponse {
  const now = params.now ?? new Date();
  const { count, stepMs, unit } = bucketCountForPeriod(params.period);
  const startMs = now.getTime() - count * stepMs;

  const buckets: UsageTimeseriesBucket[] = Array.from({ length: count }, (_, idx) => {
    const dt = new Date(startMs + idx * stepMs);
    return {
      bucket: dt.toISOString(),
      label: formatBucketLabel(dt, unit),
      api_credits: 0,
      agent_credits: 0,
      total_credits: 0,
      api_requests: 0,
      agent_runs: 0,
      cache_hits: 0,
      cache_eligible: 0,
    };
  });

  const bucketFor = (iso?: string | null): UsageTimeseriesBucket | undefined => {
    if (!iso) return undefined;
    const t = Date.parse(iso);
    if (Number.isNaN(t) || t < startMs || t > now.getTime() + stepMs) return undefined;
    const idx = Math.min(count - 1, Math.max(0, Math.floor((t - startMs) / stepMs)));
    return buckets[idx];
  };

  let apiSpend = 0;
  let agentSpend = 0;
  for (const row of params.ledger) {
    if (row.kind !== "charge") continue;
    const spent = Math.max(0, -Number(row.delta || 0));
    const isAgent = row.stage === "agent_run";
    const b = bucketFor(row.created_at);
    if (!b) continue;
    if (isAgent) {
      agentSpend += spent;
      b.agent_credits += spent;
    } else {
      apiSpend += spent;
      b.api_credits += spent;
    }
    b.total_credits += spent;
  }

  let apiReqs = 0;
  let apiOk = 0;
  let cacheHits = 0;
  let cacheEligible = 0;
  for (const log of params.logs) {
    if (log.route.startsWith("/v1/agent")) continue;
    const b = bucketFor(log.created_at);
    if (!b) continue;
    apiReqs += 1;
    b.api_requests += 1;
    if (log.status_code >= 200 && log.status_code < 400) apiOk += 1;
    if (log.method.toUpperCase() === "POST" && log.status_code >= 200 && log.status_code < 300) {
      cacheEligible += 1;
      b.cache_eligible = (b.cache_eligible ?? 0) + 1;
      if ((log.credits_settled ?? 0) === 0 && (log.credits_held ?? 0) === 0) {
        cacheHits += 1;
        b.cache_hits = (b.cache_hits ?? 0) + 1;
      }
    }
  }

  let agentCount = 0;
  let agentOk = 0;
  for (const run of params.agentRuns) {
    const b = bucketFor(run.created_at);
    if (!b) continue;
    agentCount += 1;
    b.agent_runs += 1;
    if (["completed", "stopped_step_limit", "stopped_budget", "running", "queued"].includes(run.status)) {
      agentOk += 1;
    }
  }

  const totalReqs = params.track === "api" ? apiReqs : params.track === "agent" ? agentCount : apiReqs + agentCount;
  const totalOk = params.track === "api" ? apiOk : params.track === "agent" ? agentOk : apiOk + agentOk;

  return {
    period: params.period,
    track: params.track,
    bucket_unit: unit,
    source: "client_aggregated",
    period_range: { from: new Date(startMs).toISOString(), to: now.toISOString() },
    overview: {
      api_spend: {
        credits: apiSpend,
        prev_credits: 0,
        delta_pct: null,
        sparkline: buckets.map((b) => b.api_credits),
      },
      agent_spend: {
        credits: agentSpend,
        prev_credits: 0,
        delta_pct: null,
        sparkline: buckets.map((b) => b.agent_credits),
      },
      requests: {
        total: totalReqs,
        api_requests: apiReqs,
        agent_runs: agentCount,
        success_rate: totalReqs > 0 ? Number(((totalOk / totalReqs) * 100).toFixed(1)) : 100,
        prev_total: 0,
        delta_pct: null,
        sparkline: buckets.map((b) =>
          params.track === "api" ? b.api_requests : params.track === "agent" ? b.agent_runs : b.api_requests + b.agent_runs
        ),
      },
      cache_hit_rate: {
        rate: cacheEligible > 0 ? Number(((cacheHits / cacheEligible) * 100).toFixed(1)) : 0,
        hits: cacheHits,
        eligible: cacheEligible,
        prev_rate: 0,
        delta_pct: null,
        sparkline: buckets.map((b) =>
          (b.cache_eligible ?? 0) > 0 ? Number((((b.cache_hits ?? 0) / (b.cache_eligible ?? 1)) * 100).toFixed(1)) : 0
        ),
      },
      avg_cost: {
        api_avg_credits: apiReqs > 0 ? Number((apiSpend / apiReqs).toFixed(2)) : 0,
        agent_avg_credits: agentCount > 0 ? Number((agentSpend / agentCount).toFixed(2)) : 0,
        prev_api_avg: 0,
        prev_agent_avg: 0,
        api_delta_pct: null,
        agent_delta_pct: null,
        sparkline_api: buckets.map((b) => (b.api_requests > 0 ? Number((b.api_credits / b.api_requests).toFixed(2)) : 0)),
        sparkline_agent: buckets.map((b) => (b.agent_runs > 0 ? Number((b.agent_credits / b.agent_runs).toFixed(2)) : 0)),
      },
    },
    timeseries: buckets,
  };
}
