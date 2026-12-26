import { aggregateAnalyticsFallback } from "./analytics-fallback.js";
import { DEFAULT_API_BASE_URL, HttpTransport, type HttpClientConfig } from "./http.js";
import { parseSseStream } from "./sse.js";
import {
  NiubiGEOError,
  type AccountMeResponse,
  type AgentRun,
  type AnalyticsPeriod,
  type AuditOpenSourceRepoRequest,
  type BindLeadDomainRequest,
  type BrandProfile,
  type CleanCitationsRequest,
  type CompareRunsRequest,
  type CompetitorAttributionRequest,
  type ConfirmReplyOtpRequest,
  type ContextProfileRequest,
  type ContextPromptsRequest,
  type CreateAgentRunRequest,
  type CreateAnalysisRequest,
  type CreateBaselineRequest,
  type CreateBrandRequest,
  type CreateLeadCampaignRequest,
  type CreateProbeRequest,
  type CreateRunRequest,
  type CreateWebhookRequest,
  type DiscoverLeadsRequest,
  type ForkBaselineRequest,
  type GenerateLeadDraftsRequest,
  type GenerateLeadDraftsResponse,
  type LeadCampaignsResponse,
  type LeadChannelsResponse,
  type LeadFinderCardPayload,
  type LeadOverviewResponse,
  type LeadPoolResponse,
  type MatchAudienceRequest,
  type MatchMediaRequest,
  type MatchPlanRequest,
  type PlatformsResponse,
  type RateLimitInfo,
  type RequestReplyOtpRequest,
  type RunSummary,
  type SseEvent,
  type SubmitLeadOutreachOrderRequest,
  type UnlockLeadOrderRequest,
  type UpdateBaselineRequest,
  type UpdateBrandRequest,
  type UpdateLeadJobRequest,
  type UpdateWebhookRequest,
  type UsageAnalyticsResponse,
  type UsageLedgerResponse,
  type UsageLogsResponse,
  type UsagePeriod,
  type UsageSummaryResponse,
  type UsageTimeseriesBucket,
  type UsageTrack,
  type WebhookEndpoint,
} from "./types.js";

function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function nullableNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function normalizeAnalyticsResponse(
  raw: Record<string, unknown>,
  fallbackPeriod: AnalyticsPeriod,
  fallbackTrack: UsageTrack
): UsageAnalyticsResponse {
  if (raw.overview && typeof raw.overview === "object") {
    return { ...(raw as unknown as UsageAnalyticsResponse), source: "server" };
  }

  const s = (raw.summary && typeof raw.summary === "object" ? raw.summary : {}) as Record<string, unknown>;
  const series = (Array.isArray(raw.timeseries) ? raw.timeseries : []) as UsageTimeseriesBucket[];
  const track = ((raw.track as UsageTrack) || fallbackTrack) as UsageTrack;

  const apiRequests = num(s.api_requests);
  const agentRuns = num(s.agent_runs);
  const prevApiReqs = num(s.prev_api_requests);
  const prevAgentRuns = num(s.prev_agent_runs);
  const totalReqs = track === "api" ? apiRequests : track === "agent" ? agentRuns : apiRequests + agentRuns;
  const prevTotalReqs = track === "api" ? prevApiReqs : track === "agent" ? prevAgentRuns : prevApiReqs + prevAgentRuns;

  return {
    period: String(raw.period || fallbackPeriod),
    track,
    bucket_unit: raw.bucket_unit ? String(raw.bucket_unit) : undefined,
    tz_offset_minutes: typeof raw.tz_offset_minutes === "number" ? raw.tz_offset_minutes : undefined,
    period_range: raw.period_range as { from: string; to: string } | undefined,
    source: "server",
    wallet: raw.wallet as Record<string, unknown> | undefined,
    overview: {
      api_spend: {
        credits: num(s.api_spend_credits),
        prev_credits: num(s.prev_api_spend_credits),
        delta_pct: nullableNum(s.api_spend_delta_pct),
        sparkline: series.map((b) => num(b.api_credits)),
      },
      agent_spend: {
        credits: num(s.agent_spend_credits),
        prev_credits: num(s.prev_agent_spend_credits),
        delta_pct: nullableNum(s.agent_spend_delta_pct),
        sparkline: series.map((b) => num(b.agent_credits)),
      },
      requests: {
        total: totalReqs,
        api_requests: apiRequests,
        agent_runs: agentRuns,
        success_rate: num(s.success_rate, 100),
        prev_total: prevTotalReqs,
        delta_pct: nullableNum(track === "agent" ? s.agent_runs_delta_pct : s.api_requests_delta_pct),
        sparkline: series.map((b) =>
          track === "api" ? num(b.api_requests) : track === "agent" ? num(b.agent_runs) : num(b.api_requests) + num(b.agent_runs)
        ),
      },
      cache_hit_rate: {
        rate: num(s.cache_hit_rate),
        hits: num(s.cache_hits),
        eligible: num(s.cache_eligible),
        prev_rate: num(s.prev_cache_hit_rate),
        delta_pct: nullableNum(s.cache_hit_rate_delta_pct),
        sparkline: series.map((b) => num(b.cache_hits)),
      },
      avg_cost: {
        api_avg_credits: num(s.avg_credits_per_api_call),
        agent_avg_credits: num(s.avg_credits_per_agent_run),
        prev_api_avg: num(s.prev_avg_credits_per_api_call),
        prev_agent_avg: num(s.prev_avg_credits_per_agent_run),
        api_delta_pct: nullableNum(s.avg_credits_per_api_call_delta_pct),
        agent_delta_pct: nullableNum(s.avg_credits_per_agent_run_delta_pct),
        sparkline_api: series.map((b) => (num(b.api_requests) > 0 ? Number((num(b.api_credits) / num(b.api_requests)).toFixed(2)) : 0)),
        sparkline_agent: series.map((b) => (num(b.agent_runs) > 0 ? Number((num(b.agent_credits) / num(b.agent_runs)).toFixed(2)) : 0)),
      },
    },
    timeseries: series,
    top_stages: Array.isArray(raw.by_stage)
      ? (raw.by_stage as Array<{ stage: string; track: string; calls: number; credits: number }>)
      : Array.isArray(raw.top_stages)
        ? (raw.top_stages as Array<{ stage: string; track: string; calls: number; credits: number }>)
        : undefined,
  };
}

export interface NiubiGEOClientOptions extends HttpClientConfig {}

export class NiubiGEOClient {
  private readonly http: HttpTransport;

  constructor(options: NiubiGEOClientOptions = {}) {
    this.http = new HttpTransport({
      apiKey: options.apiKey,
      baseUrl: options.baseUrl ?? DEFAULT_API_BASE_URL,
      fetchImpl: options.fetchImpl,
      defaultTimeoutMs: options.defaultTimeoutMs,
    });
  }

  get baseUrl(): string {
    return this.http.getBaseUrl();
  }

  get hasApiKey(): boolean {
    return this.http.hasApiKey();
  }

  get lastRateLimit(): RateLimitInfo | undefined {
    return this.http.lastRateLimit;
  }

  // ---- Health & Account ----

  health(signal?: AbortSignal): Promise<{ status: string; service: string; version: string }> {
    return this.http.requestJson({ method: "GET", path: "/health", signal });
  }

  getMe(signal?: AbortSignal): Promise<AccountMeResponse> {
    return this.http.requestJson({ method: "GET", path: "/v1/me", signal });
  }

  getPlatforms(signal?: AbortSignal): Promise<PlatformsResponse> {
    return this.http.requestJson({ method: "GET", path: "/v1/platforms", signal });
  }

  // ---- Usage, Analytics, Logs & Ledger ----

  getUsage(params?: { period?: UsagePeriod; stage?: string; limit?: number }, signal?: AbortSignal): Promise<UsageSummaryResponse> {
    return this.http.requestJson({
      method: "GET",
      path: "/v1/usage",
      query: {
        period: params?.period ?? "monthly",
        stage: params?.stage,
        limit: params?.limit,
      },
      signal,
    });
  }

  async getUsageAnalytics(
    params?: { period?: AnalyticsPeriod; track?: UsageTrack; tz?: string; tz_offset?: number },
    signal?: AbortSignal
  ): Promise<UsageAnalyticsResponse> {
    const period = params?.period ?? "monthly";
    const track = params?.track ?? "all";
    const tzOffset =
      params?.tz_offset !== undefined
        ? params.tz_offset
        : typeof Date !== "undefined"
          ? -new Date().getTimezoneOffset()
          : 0;

    try {
      const raw = await this.http.requestJson<Record<string, unknown>>({
        method: "GET",
        path: "/v1/usage/analytics",
        query: {
          period,
          track,
          tz: params?.tz,
          tz_offset: tzOffset,
        },
        signal,
      });
      return normalizeAnalyticsResponse(raw, period, track);
    } catch (err) {
      // Graceful fallback when pointed at older local gateways that have not yet mounted /v1/usage/analytics
      if (err instanceof NiubiGEOError && err.status === 404) {
        const legacyPeriod = period === "daily" ? "24h" : period === "weekly" ? "7d" : period === "yearly" ? "1y" : "30d";
        const [logsRes, agentRes, ledgerRes] = await Promise.all([
          this.getUsageLogs({ period: legacyPeriod, limit: 200 }, signal).catch(() => ({ logs: [] })),
          this.listAgentRuns({ limit: 100 }, signal).catch(() => ({ runs: [] })),
          this.getUsageLedger({ period: legacyPeriod, limit: 500 }, signal).catch(() => ({ ledger: [], count: 0 })),
        ]);
        return aggregateAnalyticsFallback({
          period,
          track,
          logs: logsRes.logs ?? [],
          agentRuns: agentRes.runs ?? [],
          ledger: ledgerRes.ledger ?? [],
        });
      }
      throw err;
    }
  }

  async getUsageLogs(
    params?: {
      period?: UsagePeriod;
      stage?: string;
      status_code?: number;
      status_group?: "2xx" | "4xx" | "5xx";
      limit?: number;
      offset?: number;
    },
    signal?: AbortSignal
  ): Promise<UsageLogsResponse> {
    const raw = await this.http.requestJson<Record<string, unknown>>({
      method: "GET",
      path: "/v1/usage/logs",
      query: {
        period: params?.period ?? "monthly",
        stage: params?.stage,
        status_code: params?.status_code,
        status_group: params?.status_group,
        format: "json",
        limit: params?.limit ?? 50,
        offset: params?.offset ?? 0,
      },
      signal,
    });
    const logs = Array.isArray(raw.logs)
      ? (raw.logs as UsageLogsResponse["logs"])
      : Array.isArray(raw.items)
        ? (raw.items as UsageLogsResponse["logs"])
        : [];
    return {
      logs,
      total: typeof raw.total === "number" ? raw.total : logs.length,
      count: typeof raw.count === "number" ? raw.count : logs.length,
      limit: typeof raw.limit === "number" ? raw.limit : undefined,
      offset: typeof raw.offset === "number" ? raw.offset : undefined,
    };
  }

  exportUsageLogsCsv(
    params?: { period?: UsagePeriod; stage?: string; status_group?: "2xx" | "4xx" | "5xx" },
    signal?: AbortSignal
  ): Promise<{ text: string; filename?: string; contentType: string }> {
    return this.http.requestText({
      method: "GET",
      path: "/v1/usage/logs",
      query: {
        period: params?.period ?? "monthly",
        stage: params?.stage,
        status_group: params?.status_group,
        format: "csv",
      },
      accept: "text/csv",
      signal,
    });
  }

  getUsageLedger(
    params?: { period?: UsagePeriod; stage?: string; limit?: number; offset?: number },
    signal?: AbortSignal
  ): Promise<UsageLedgerResponse> {
    return this.http.requestJson({
      method: "GET",
      path: "/v1/usage/ledger",
      query: {
        period: params?.period ?? "monthly",
        stage: params?.stage,
        format: "json",
        limit: params?.limit ?? 100,
        offset: params?.offset ?? 0,
      },
      signal,
    });
  }

  exportUsageLedgerCsv(
    params?: { period?: UsagePeriod; stage?: string },
    signal?: AbortSignal
  ): Promise<{ text: string; filename?: string; contentType: string }> {
    return this.http.requestText({
      method: "GET",
      path: "/v1/usage/ledger",
      query: {
        period: params?.period ?? "monthly",
        stage: params?.stage,
        format: "csv",
      },
      accept: "text/csv",
      signal,
    });
  }

  // ---- Brands ----

  listBrands(signal?: AbortSignal): Promise<{ brands: BrandProfile[]; count: number; brand_limit?: number }> {
    return this.http.requestJson({ method: "GET", path: "/v1/brands", signal });
  }

  createBrand(
    body: CreateBrandRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<{ created: boolean; brand: BrandProfile }> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/brands",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  getBrand(brandId: string, signal?: AbortSignal): Promise<{ brand: BrandProfile }> {
    return this.http.requestJson({ method: "GET", path: `/v1/brands/${encodeURIComponent(brandId)}`, signal });
  }

  updateBrand(brandId: string, body: UpdateBrandRequest, signal?: AbortSignal): Promise<{ brand: BrandProfile }> {
    return this.http.requestJson({
      method: "PATCH",
      path: `/v1/brands/${encodeURIComponent(brandId)}`,
      body,
      signal,
    });
  }

  deleteBrand(brandId: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({ method: "DELETE", path: `/v1/brands/${encodeURIComponent(brandId)}`, signal });
  }

  // ---- Full Diagnosis Runs & Compare ----

  estimateRun(
    body: { brand_id?: string; platforms?: string[]; question_count?: number },
    signal?: AbortSignal
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({ method: "POST", path: "/v1/runs/estimate", body, signal });
  }

  createRun(body: CreateRunRequest, opts?: { idempotencyKey?: string; signal?: AbortSignal }): Promise<RunSummary> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/runs",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  listRuns(params?: { brand_id?: string; limit?: number }, signal?: AbortSignal): Promise<{ runs: RunSummary[]; count: number }> {
    return this.http.requestJson({
      method: "GET",
      path: "/v1/runs",
      query: { brand_id: params?.brand_id, limit: params?.limit ?? 20 },
      signal,
    });
  }

  getRun(runId: string, signal?: AbortSignal): Promise<RunSummary> {
    return this.http.requestJson({ method: "GET", path: `/v1/runs/${encodeURIComponent(runId)}`, signal });
  }

  async *streamRunEvents(runId: string, signal?: AbortSignal): AsyncGenerator<SseEvent, void, unknown> {
    const res = await this.http.rawFetch({
      method: "GET",
      path: `/v1/runs/${encodeURIComponent(runId)}/events`,
      accept: "text/event-stream",
      signal,
      timeoutMs: 0,
    });
    if (!res.body) return;
    yield* parseSseStream(res.body, signal);
  }

  getRunReport(runId: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "GET",
      path: `/v1/runs/${encodeURIComponent(runId)}/report`,
      query: { format: "json" },
      signal,
    });
  }

  exportRunReportCsv(runId: string, signal?: AbortSignal): Promise<{ text: string; filename?: string; contentType: string }> {
    return this.http.requestText({
      method: "GET",
      path: `/v1/runs/${encodeURIComponent(runId)}/report`,
      query: { format: "csv" },
      accept: "text/csv",
      signal,
    });
  }

  compareRuns(body: CompareRunsRequest, opts?: { idempotencyKey?: string; signal?: AbortSignal }): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/runs/compare",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  // ---- Stateless Atomic Pipeline (Stages 1-5 & Extensions) ----

  extractContextProfile(
    body: ContextProfileRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/context/profile",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  getContext(contextId: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({ method: "GET", path: `/v1/context/${encodeURIComponent(contextId)}`, signal });
  }

  contextPrompts(
    body: ContextPromptsRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/context/prompts",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  estimateProbe(body: { platforms?: string[]; prompt_count?: number }, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({ method: "POST", path: "/v1/probes/estimate", body, signal });
  }

  createProbe(body: CreateProbeRequest, opts?: { idempotencyKey?: string; signal?: AbortSignal }): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/probes",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  getProbe(probeId: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({ method: "GET", path: `/v1/probes/${encodeURIComponent(probeId)}`, signal });
  }

  async *streamProbeEvents(probeId: string, signal?: AbortSignal): AsyncGenerator<SseEvent, void, unknown> {
    const res = await this.http.rawFetch({
      method: "GET",
      path: `/v1/probes/${encodeURIComponent(probeId)}/events`,
      accept: "text/event-stream",
      signal,
      timeoutMs: 0,
    });
    if (!res.body) return;
    yield* parseSseStream(res.body, signal);
  }

  cleanCitations(
    body: CleanCitationsRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/citations/clean",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  createAnalysis(
    body: CreateAnalysisRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/analyses",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  getAnalysis(analysisId: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({ method: "GET", path: `/v1/analyses/${encodeURIComponent(analysisId)}`, signal });
  }

  // ---- Competitors, Attribution & Growth Match ----

  listCompetitors(
    params?: { brand_id?: string; status?: string; q?: string },
    signal?: AbortSignal
  ): Promise<{ competitors: Array<Record<string, unknown>>; kpis?: Record<string, unknown>; competitor_limit?: number }> {
    return this.http.requestJson({
      method: "GET",
      path: "/v1/competitors",
      query: { brand_id: params?.brand_id, status: params?.status, q: params?.q },
      signal,
    });
  }

  listBrandCompetitors(
    brandId: string,
    signal?: AbortSignal
  ): Promise<{ brand_id: string; brand_name: string; competitors: Array<Record<string, unknown>> }> {
    return this.http.requestJson({
      method: "GET",
      path: `/v1/brands/${encodeURIComponent(brandId)}/competitors`,
      signal,
    });
  }

  addBrandCompetitor(
    brandId: string,
    body: {
      brand_name?: string;
      domain?: string;
      category_tag?: string;
      overview?: string;
      official_claims?: string[];
      default_test_questions?: string[];
      default_ai_platforms?: string[];
    },
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: `/v1/brands/${encodeURIComponent(brandId)}/competitors`,
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  removeBrandCompetitor(
    brandId: string,
    competitorId: string,
    deleteIfUnlinked = false,
    signal?: AbortSignal
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "DELETE",
      path: `/v1/brands/${encodeURIComponent(brandId)}/competitors/${encodeURIComponent(competitorId)}`,
      query: { delete_if_unlinked: deleteIfUnlinked },
      signal,
    });
  }

  getCompetitorAnalysis(brandId: string, competitorId: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "GET",
      path: `/v1/brands/${encodeURIComponent(brandId)}/competitors/${encodeURIComponent(competitorId)}/analysis`,
      signal,
    });
  }

  diagnoseCompetitor(
    competitorId: string,
    body: { platforms?: string[]; max_credits?: number } = {},
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: `/v1/competitors/${encodeURIComponent(competitorId)}/diagnose`,
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  attributeCompetitor(
    body: CompetitorAttributionRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/attributions/competitor",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  getAttribution(attributionId: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "GET",
      path: `/v1/attributions/${encodeURIComponent(attributionId)}`,
      signal,
    });
  }

  matchPlans(body: MatchPlanRequest, opts?: { idempotencyKey?: string; signal?: AbortSignal }): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/plans/match",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  matchMedia(body: MatchMediaRequest, opts?: { idempotencyKey?: string; signal?: AbortSignal }): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/media/match",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  matchAudiences(
    body: MatchAudienceRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/audiences/match",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  auditOpenSourceRepo(
    body: AuditOpenSourceRepoRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/audits/opensource-repo",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  // ---- Monitoring ----

  getBrandMonitoring(brandId: string, baselineId?: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "GET",
      path: `/v1/monitoring/brands/${encodeURIComponent(brandId)}`,
      query: { baseline_id: baselineId },
      signal,
    });
  }

  getCompetitorMonitoring(competitorId: string, baselineId?: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "GET",
      path: `/v1/monitoring/competitors/${encodeURIComponent(competitorId)}`,
      query: { baseline_id: baselineId },
      signal,
    });
  }

  createBaseline(
    body: CreateBaselineRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/monitoring/baselines",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  getBaseline(baselineId: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "GET",
      path: `/v1/monitoring/baselines/${encodeURIComponent(baselineId)}`,
      signal,
    });
  }

  updateBaseline(baselineId: string, body: UpdateBaselineRequest, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "PATCH",
      path: `/v1/monitoring/baselines/${encodeURIComponent(baselineId)}`,
      body,
      signal,
    });
  }

  forkBaseline(
    baselineId: string,
    body: ForkBaselineRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: `/v1/monitoring/baselines/${encodeURIComponent(baselineId)}/fork`,
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  triggerSnapshot(
    baselineId: string,
    body: { max_credits?: number } = {},
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: `/v1/monitoring/baselines/${encodeURIComponent(baselineId)}/snapshots`,
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  diffBaseline(
    baselineId: string,
    params?: { from_seq?: number; to_seq?: number },
    signal?: AbortSignal
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "GET",
      path: `/v1/monitoring/baselines/${encodeURIComponent(baselineId)}/diff`,
      query: { from_seq: params?.from_seq, to_seq: params?.to_seq },
      signal,
    });
  }

  // ---- Hosted Agent ----

  private normalizeAgentRun(raw: AgentRun): AgentRun {
    const fs = raw.final_summary;
    const fsObj = fs && typeof fs === "object" ? fs : null;
    const creditsCharged = raw.credits?.charged ?? raw.credits_charged ?? 0;
    const creditsHeld = raw.credits?.held ?? raw.credits_held ?? 0;
    const maxCredits = raw.credits?.max_credits ?? raw.max_credits;
    const steps = Array.isArray(raw.steps)
      ? raw.steps.map((s) => ({
          ...s,
          credits_charged: s.credits_charged ?? s.credits_used ?? 0,
          output_summary: s.output_summary ?? s.summary ?? s.output,
        }))
      : raw.steps;

    return {
      ...raw,
      max_credits: maxCredits,
      credits_held: creditsHeld,
      credits_charged: creditsCharged,
      executive_summary:
        raw.executive_summary ??
        (fsObj ? fsObj.executive_summary ?? null : typeof fs === "string" ? fs : null),
      key_findings: raw.key_findings ?? fsObj?.key_findings ?? [],
      attribution_summary: raw.attribution_summary ?? fsObj?.attribution_summary ?? null,
      recommended_actions: raw.recommended_actions ?? fsObj?.recommended_actions ?? [],
      completed_at: raw.completed_at ?? raw.finished_at ?? null,
      steps,
    };
  }

  async createAgentRun(
    body: CreateAgentRunRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<AgentRun> {
    const res = await this.http.requestJson<AgentRun>({
      method: "POST",
      path: "/v1/agent/runs",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
    return this.normalizeAgentRun(res);
  }

  async listAgentRuns(
    params?: { brand_id?: string; status?: string; period?: string; limit?: number; offset?: number },
    signal?: AbortSignal
  ): Promise<{ runs: AgentRun[]; count?: number; total?: number }> {
    const res = await this.http.requestJson<{ runs: AgentRun[]; count?: number; total?: number }>({
      method: "GET",
      path: "/v1/agent/runs",
      query: {
        brand_id: params?.brand_id,
        status: params?.status,
        period: params?.period,
        limit: params?.limit ?? 20,
        offset: params?.offset ?? 0,
      },
      signal,
    });
    return { ...res, runs: (res.runs ?? []).map((r) => this.normalizeAgentRun(r)) };
  }

  async getAgentRun(agentRunId: string, signal?: AbortSignal): Promise<AgentRun> {
    const res = await this.http.requestJson<AgentRun>({
      method: "GET",
      path: `/v1/agent/runs/${encodeURIComponent(agentRunId)}`,
      signal,
    });
    return this.normalizeAgentRun(res);
  }

  async *streamAgentEvents(agentRunId: string, signal?: AbortSignal): AsyncGenerator<SseEvent, void, unknown> {
    const res = await this.http.rawFetch({
      method: "GET",
      path: `/v1/agent/runs/${encodeURIComponent(agentRunId)}/events`,
      accept: "text/event-stream",
      signal,
      timeoutMs: 0,
    });
    if (!res.body) return;
    yield* parseSseStream(res.body, signal);
  }

  async cancelAgentRun(agentRunId: string, signal?: AbortSignal): Promise<AgentRun> {
    const res = await this.http.requestJson<AgentRun>({
      method: "POST",
      path: `/v1/agent/runs/${encodeURIComponent(agentRunId)}/cancel`,
      body: {},
      signal,
    });
    return this.normalizeAgentRun(res);
  }

  // ---- Webhooks & Tasks ----

  listWebhooks(signal?: AbortSignal): Promise<{ endpoints: WebhookEndpoint[]; supported_events?: string[] }> {
    return this.http.requestJson({ method: "GET", path: "/v1/webhooks", signal });
  }

  createWebhook(
    body: CreateWebhookRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<WebhookEndpoint> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/webhooks",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  updateWebhook(endpointId: string, body: UpdateWebhookRequest, signal?: AbortSignal): Promise<WebhookEndpoint> {
    return this.http.requestJson({
      method: "PATCH",
      path: `/v1/webhooks/${encodeURIComponent(endpointId)}`,
      body,
      signal,
    });
  }

  deleteWebhook(endpointId: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "DELETE",
      path: `/v1/webhooks/${encodeURIComponent(endpointId)}`,
      signal,
    });
  }

  rotateWebhookSecret(
    endpointId: string,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<WebhookEndpoint> {
    return this.http.requestJson({
      method: "POST",
      path: `/v1/webhooks/${encodeURIComponent(endpointId)}/rotate-secret`,
      body: {},
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  testWebhook(
    endpointId: string,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: `/v1/webhooks/${encodeURIComponent(endpointId)}/test`,
      body: {},
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  listWebhookDeliveries(
    endpointId: string,
    limit = 25,
    signal?: AbortSignal
  ): Promise<{ deliveries: Array<Record<string, unknown>> }> {
    return this.http.requestJson({
      method: "GET",
      path: `/v1/webhooks/${encodeURIComponent(endpointId)}/deliveries`,
      query: { limit },
      signal,
    });
  }

  listTasks(params?: { brand_id?: string; order_no?: string }, signal?: AbortSignal): Promise<{ tasks: Array<Record<string, unknown>>; count: number }> {
    return this.http.requestJson({
      method: "GET",
      path: "/v1/tasks",
      query: { brand_id: params?.brand_id, order_no: params?.order_no },
      signal,
    });
  }

  getTaskDeliverables(taskId: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "GET",
      path: `/v1/tasks/${encodeURIComponent(taskId)}/deliverables`,
      signal,
    });
  }

  // ---- Find Your Customers (Lead Finder & 1v1 Outreach) ----

  discoverLeads(
    body: DiscoverLeadsRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<LeadFinderCardPayload> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/leads/discover",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  getLeadOrder(
    orderId: string,
    params?: { locale?: string },
    signal?: AbortSignal
  ): Promise<LeadFinderCardPayload> {
    return this.http.requestJson({
      method: "GET",
      path: `/v1/leads/orders/${encodeURIComponent(orderId)}`,
      query: { locale: params?.locale },
      signal,
    });
  }

  unlockLeadOrder(
    orderId: string,
    body: UnlockLeadOrderRequest = {},
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<LeadFinderCardPayload> {
    return this.http.requestJson({
      method: "POST",
      path: `/v1/leads/orders/${encodeURIComponent(orderId)}/unlock`,
      body: {
        tier: body.tier ?? "standard",
        requested_count: body.requested_count ?? 25,
        locale: body.locale,
      },
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  exportLeadOrder(
    orderId: string,
    format: "xlsx" | "csv" = "xlsx",
    signal?: AbortSignal
  ): Promise<{ bytes: Uint8Array; filename?: string; contentType: string }> {
    return this.http.requestBytes({
      method: "GET",
      path: `/v1/leads/orders/${encodeURIComponent(orderId)}/export`,
      query: { format },
      accept:
        format === "csv"
          ? "text/csv, application/octet-stream"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/octet-stream",
      signal,
    });
  }

  getLeadsOverview(params?: { limit?: number }, signal?: AbortSignal): Promise<LeadOverviewResponse> {
    return this.http.requestJson({
      method: "GET",
      path: "/v1/leads/overview",
      query: { limit: params?.limit },
      signal,
    });
  }

  listLeadPool(
    params?: {
      search?: string;
      country?: string;
      industry?: string;
      status?: string;
      limit?: number;
    },
    signal?: AbortSignal
  ): Promise<LeadPoolResponse> {
    return this.http.requestJson({
      method: "GET",
      path: "/v1/leads/pool",
      query: {
        search: params?.search,
        country: params?.country,
        industry: params?.industry,
        status: params?.status,
        limit: params?.limit,
      },
      signal,
    });
  }

  generateLeadDrafts(
    body: GenerateLeadDraftsRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<GenerateLeadDraftsResponse> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/leads/drafts/generate",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  listLeadCampaigns(params?: { limit?: number }, signal?: AbortSignal): Promise<LeadCampaignsResponse> {
    return this.http.requestJson({
      method: "GET",
      path: "/v1/leads/campaigns",
      query: { limit: params?.limit },
      signal,
    });
  }

  createLeadCampaign(
    body: CreateLeadCampaignRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/leads/campaigns",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  submitLeadOutreachOrder(
    body: SubmitLeadOutreachOrderRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/leads/orders",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  updateLeadCampaignJob(
    campaignId: string,
    jobId: string,
    body: UpdateLeadJobRequest,
    signal?: AbortSignal
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "PATCH",
      path: `/v1/leads/campaigns/${encodeURIComponent(campaignId)}/jobs/${encodeURIComponent(jobId)}`,
      body,
      signal,
    });
  }

  excludeLeadCampaignJob(
    campaignId: string,
    jobId: string,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: `/v1/leads/campaigns/${encodeURIComponent(campaignId)}/jobs/${encodeURIComponent(jobId)}/exclude`,
      body: {},
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  launchLeadCampaign(
    campaignId: string,
    body: { fast_dispatch?: boolean } = {},
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: `/v1/leads/campaigns/${encodeURIComponent(campaignId)}/launch`,
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  cancelLeadCampaign(
    campaignId: string,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: `/v1/leads/campaigns/${encodeURIComponent(campaignId)}/cancel`,
      body: {},
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  listLeadChannels(signal?: AbortSignal): Promise<LeadChannelsResponse> {
    return this.http.requestJson({
      method: "GET",
      path: "/v1/leads/channels",
      signal,
    });
  }

  requestReplyIdentityOtp(
    body: RequestReplyOtpRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/leads/reply-identities/request-otp",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  confirmReplyIdentityOtp(
    body: ConfirmReplyOtpRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/leads/reply-identities/confirm-otp",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  bindLeadSenderDomain(
    body: BindLeadDomainRequest,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: "/v1/leads/domains",
      body,
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  verifyLeadSenderDomain(
    domainId: string,
    opts?: { idempotencyKey?: string; signal?: AbortSignal }
  ): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "POST",
      path: `/v1/leads/domains/${encodeURIComponent(domainId)}/verify`,
      body: {},
      idempotencyKey: opts?.idempotencyKey,
      signal: opts?.signal,
    });
  }

  deleteLeadSenderDomain(domainId: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    return this.http.requestJson({
      method: "DELETE",
      path: `/v1/leads/domains/${encodeURIComponent(domainId)}`,
      signal,
    });
  }
}
