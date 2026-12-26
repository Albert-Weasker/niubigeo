export type AnalyticsPeriod = "daily" | "weekly" | "monthly" | "yearly";
export type LegacyPeriod = "24h" | "7d" | "30d" | "1y" | "month";
export type UsagePeriod = AnalyticsPeriod | LegacyPeriod;
export type UsageTrack = "all" | "api" | "agent";
export type TargetType = "website" | "opensource_repo" | "description";

export interface RateLimitInfo {
  limit?: number;
  remaining?: number;
  reset?: string;
  retryAfter?: number;
  requestId?: string;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  retryable: boolean;
  request_id?: string;
}

export class NiubiGEOError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryable: boolean;
  readonly requestId?: string;
  readonly rateLimit?: RateLimitInfo;

  constructor(
    message: string,
    opts: {
      status: number;
      code: string;
      retryable?: boolean;
      requestId?: string;
      rateLimit?: RateLimitInfo;
    }
  ) {
    super(message);
    this.name = "NiubiGEOError";
    this.status = opts.status;
    this.code = opts.code;
    this.retryable = Boolean(opts.retryable);
    this.requestId = opts.requestId;
    this.rateLimit = opts.rateLimit;
  }
}

export interface ParsedTarget {
  raw: string;
  kind: "website" | "opensource_repo";
  domain: string;
  url: string;
  brandName: string;
  repoSlug?: string;
}

export interface AccountMeResponse {
  workspace: {
    id: string;
    name: string;
    plan: string;
  };
  usage_tier: number;
  credits: {
    wallet: string;
    balance: number;
    held: number;
    available: number;
    expiring_soon: number;
    lifetime_recharged_usd?: number;
  };
  api_key: {
    id: string;
    key_id: string;
    prefix: string;
    last4: string;
    environment: string;
    name: string;
    scopes: string[];
    role_ceiling: string;
    effective_role: string;
    brand_access_mode?: string;
    authorized_brand_ids?: string[] | null;
    monthly_credit_cap?: number | null;
    monthly_credits_used?: number;
    monthly_credits_held?: number;
    per_run_credit_cap?: number | null;
  };
  limits: {
    usage_tier: number;
    requests_per_minute: number;
    max_concurrent_runs: number;
  };
}

export interface PlatformCatalogItem {
  id: string;
  label: string;
  group?: "cn" | "global" | string;
  available?: boolean;
  description?: string;
}

export interface PlatformsResponse {
  platforms: PlatformCatalogItem[];
}

export interface UsageTimeseriesBucket {
  bucket: string;
  label: string;
  api_credits: number;
  agent_credits: number;
  total_credits: number;
  api_requests: number;
  agent_runs: number;
  cache_hits?: number;
  cache_eligible?: number;
}

export interface UsageAnalyticsResponse {
  period: string;
  track: UsageTrack;
  bucket_unit?: string;
  tz_offset_minutes?: number;
  period_range?: { from: string; to: string };
  source?: "server" | "client_aggregated";
  wallet?: Record<string, unknown>;
  overview: {
    api_spend: {
      credits: number;
      prev_credits: number;
      delta_pct: number | null;
      sparkline: number[];
    };
    agent_spend: {
      credits: number;
      prev_credits: number;
      delta_pct: number | null;
      sparkline: number[];
    };
    requests: {
      total: number;
      api_requests: number;
      agent_runs: number;
      success_rate: number;
      prev_total: number;
      delta_pct: number | null;
      sparkline: number[];
    };
    cache_hit_rate: {
      rate: number;
      hits: number;
      eligible: number;
      prev_rate: number;
      delta_pct: number | null;
      sparkline: number[];
    };
    avg_cost: {
      api_avg_credits: number;
      agent_avg_credits: number;
      prev_api_avg: number;
      prev_agent_avg: number;
      api_delta_pct: number | null;
      agent_delta_pct: number | null;
      sparkline_api: number[];
      sparkline_agent: number[];
    };
  };
  timeseries: UsageTimeseriesBucket[];
  top_stages?: Array<{ stage: string; track: string; calls: number; credits: number }>;
  top_keys?: Array<{
    api_key_id: string | null;
    key_name: string;
    masked_key: string;
    api_credits: number;
    agent_credits: number;
    total_credits: number;
    api_requests: number;
    agent_runs: number;
  }>;
}

export interface UsageLogEntry {
  id?: string;
  request_id?: string;
  key_id?: string;
  method: string;
  route: string;
  stage?: string;
  status_code: number;
  credits_held?: number;
  credits_settled?: number;
  latency_ms?: number;
  ip_country?: string;
  created_at: string;
}

export interface UsageLogsResponse {
  logs: UsageLogEntry[];
  total?: number;
  count?: number;
  limit?: number;
  offset?: number;
}

export interface CreditLedgerEntry {
  id?: string;
  kind: string;
  stage?: string;
  delta: number;
  balance_after?: number;
  reason?: string;
  created_at: string;
  ref_id?: string;
}

export interface UsageLedgerResponse {
  period?: string;
  wallet?: Record<string, unknown>;
  ledger: CreditLedgerEntry[];
  count: number;
}

export interface UsageSummaryResponse {
  period: string;
  wallet?: Record<string, unknown>;
  totals?: Record<string, unknown>;
  by_stage?: Array<Record<string, unknown>>;
  ledger?: CreditLedgerEntry[];
  [key: string]: unknown;
}

export interface BrandProfile {
  brand_id: string;
  brand_name: string;
  root_domain: string;
  logo_url?: string;
  market_regions: string[];
  query_language: string;
  default_ai_platforms: string[];
  business_profile: {
    one_liner?: string;
    core_offerings?: string[];
    target_customers?: string[];
    excluded_scope?: string[];
  };
  tracked_questions: Array<string | { id?: string; text: string; scene?: string; intent?: string }>;
  watched_competitors: Array<Record<string, unknown>>;
  latest_run_id?: string | null;
  total_runs_count: number;
  latest_rec_rate?: number | null;
  prev_rec_rate?: number | null;
  updated_at?: string | null;
}

export interface CreateBrandRequest {
  brand_name: string;
  domain: string;
  market_regions?: string[];
  query_language?: string;
  default_ai_platforms?: string[];
  business_profile?: {
    one_liner?: string;
    core_offerings?: string[];
    target_customers?: string[];
    excluded_scope?: string[];
  };
  tracked_questions?: string[];
}

export interface UpdateBrandRequest {
  brand_name?: string;
  market_regions?: string[];
  query_language?: string;
  default_ai_platforms?: string[];
  business_profile?: {
    one_liner?: string;
    core_offerings?: string[];
    target_customers?: string[];
    excluded_scope?: string[];
  };
  tracked_questions?: string[];
  extra_websites?: string[];
}

export interface RunSummary {
  run_id: string;
  brand_id?: string;
  brand_name?: string;
  brand_domain?: string;
  target_type?: "brand" | "competitor";
  competitor_id?: string | null;
  status: string;
  phase?: string;
  progress?: Record<string, unknown>;
  platforms?: string[];
  credits?: {
    estimated?: number;
    held?: number;
    settled?: number | null;
    released?: number | null;
  };
  recommendation_rate?: number | null;
  mention_rate?: number | null;
  top_pick_rate?: number | null;
  source?: string;
  metadata?: Record<string, unknown>;
  created_at?: string | null;
  completed_at?: string | null;
  links?: {
    status?: string;
    events?: string;
    report?: string;
  };
  [key: string]: unknown;
}

export interface CreateRunRequest {
  brand_id?: string;
  target?: { type: "brand"; brand_id: string };
  mode?: "retest" | "full";
  platforms?: string[];
  max_credits?: number;
  metadata?: Record<string, unknown>;
}

export interface ContextProfileRequest {
  target: {
    type: TargetType;
    url?: string;
    brand_name?: string;
    description?: string;
  };
  language?: string;
  region?: string;
  force_refresh?: boolean;
  max_credits?: number;
}

export interface ContextPromptsRequest {
  mode?: "generate" | "validate";
  context_id?: string;
  brand_id?: string;
  profile?: Record<string, unknown>;
  custom_prompts?: string[];
  count?: number;
  language?: string;
  region?: string;
  priority_keywords?: string[];
  force_refresh?: boolean;
  max_credits?: number;
}

export interface CreateProbeRequest {
  prompt_set_id?: string;
  prompts?: Array<string | Record<string, unknown>>;
  platforms?: string[];
  language?: string;
  region?: string;
  max_credits?: number;
  metadata?: Record<string, unknown>;
}

export interface CleanCitationsRequest {
  urls?: Array<string | Record<string, unknown>>;
  probe_id?: string;
  context_id?: string;
  brand_id?: string;
  own_brand_name?: string;
  own_domain?: string;
  competitors?: Array<string | Record<string, unknown>>;
  max_credits?: number;
}

export interface CreateAnalysisRequest {
  brand_name?: string;
  brand_domain?: string;
  context_id?: string;
  brand_id?: string;
  aliases?: string[];
  known_competitors?: Array<string | Record<string, unknown>>;
  probe_id?: string;
  samples?: Array<Record<string, unknown>>;
  language?: string;
  max_credits?: number;
}

export interface CompetitorAttributionRequest {
  brand_id?: string;
  competitor_id?: string;
  analysis_id?: string;
  context_id?: string;
  own_brand_name?: string;
  own_brand_domain?: string;
  own_one_liner?: string;
  own_core_offerings?: string[];
  competitor_name?: string;
  competitor_domain?: string;
  own_citation_domains?: string[];
  competitor_citation_domains?: string[];
  evidence_snippets?: Array<Record<string, unknown>>;
  force_refresh?: boolean;
  max_credits?: number;
}

export interface MatchPlanRequest {
  brand_id?: string;
  competitor_id?: string;
  attribution_id?: string;
  analysis_id?: string;
  context_id?: string;
  own_brand_name?: string;
  own_brand_domain?: string;
  competitor_name?: string;
  competitor_domain?: string;
  industry?: string;
  keywords?: string[];
  target_type?: string;
  language?: string;
  region?: string;
  source_gap_breakdown?: Array<Record<string, unknown>>;
  pressure_points?: Array<unknown>;
  barriers?: Array<Record<string, unknown>>;
  winning_citation_domains?: string[];
  recommended_sku_types?: string[];
  include_oss_audit?: boolean;
  budget_tier?: string;
  max_credits?: number;
}

export interface MatchMediaRequest {
  brand_id?: string;
  context_id?: string;
  analysis_id?: string;
  brand_domain?: string;
  industry?: string;
  keywords?: string[];
  cited_domains?: string[];
  language?: string;
  region?: string;
  target_type?: string;
  budget_tier?: string;
  batch_offset?: number;
  batch_size?: number;
  max_item_credits?: number;
  max_credits?: number;
}

export interface MatchAudienceRequest {
  brand_id?: string;
  context_id?: string;
  brand_name?: string;
  brand_domain?: string;
  industry?: string;
  description?: string;
  core_products?: string[];
  target_customers?: string[];
  competitors?: string[];
  keywords?: string[];
  language?: string;
  force_refresh?: boolean;
  max_credits?: number;
}

export interface AuditOpenSourceRepoRequest {
  repo_url?: string;
  context_id?: string;
  brand_id?: string;
  use_cache?: boolean;
  max_credits?: number;
}

export interface CompareRunsRequest {
  baseline_run_id?: string;
  current_run_id?: string;
  baseline_analysis_id?: string;
  current_analysis_id?: string;
  baseline_snapshot?: Record<string, unknown>;
  current_snapshot?: Record<string, unknown>;
  max_credits?: number;
}

export interface CreateBaselineRequest {
  target_type?: "brand" | "competitor";
  brand_id?: string;
  competitor_id?: string;
  baseline_title?: string;
  pinned_questions?: Array<string | Record<string, unknown>>;
  pinned_competitors?: Array<string | Record<string, unknown>>;
  pinned_ai_platforms?: string[];
  pinned_market_config?: Record<string, unknown>;
  schedule_config?: Record<string, unknown>;
  adopt_run_id?: string;
  run_initial_probe?: boolean;
  max_credits?: number;
}

export interface UpdateBaselineRequest {
  schedule_config?: Record<string, unknown>;
  status?: "active" | "paused";
  baseline_title?: string;
}

export interface ForkBaselineRequest {
  baseline_title?: string;
  pinned_questions: Array<string | Record<string, unknown>>;
  pinned_competitors?: Array<string | Record<string, unknown>>;
  pinned_ai_platforms: string[];
  pinned_market_config?: Record<string, unknown>;
  schedule_config?: Record<string, unknown>;
  run_initial_probe?: boolean;
  max_credits?: number;
}

export interface CreateAgentRunRequest {
  goal: string;
  brand_id?: string;
  previous_agent_run_id?: string;
  context_id?: string;
  run_id?: string;
  max_steps?: number;
  max_credits?: number;
  timeout_seconds?: number;
  allow_approval_drafts?: boolean;
  language?: string;
  metadata?: Record<string, unknown>;
}

export interface AgentRunStep {
  step_index: number;
  tool_name: string;
  tool_tier?: string;
  title?: string;
  status: string;
  summary?: string;
  credits_charged?: number;
  credits_used?: number;
  duration_ms?: number;
  input_summary?: unknown;
  output_summary?: unknown;
  output?: unknown;
  error?: string | null;
  created_at?: string;
}

export interface AgentFinalSummary {
  executive_summary?: string;
  key_findings?: string[];
  attribution_summary?: string;
  recommended_actions?: string[];
  pending_order_ids?: string[];
}

export interface AgentRun {
  agent_run_id: string;
  id?: string;
  brand_id?: string | null;
  goal: string;
  status: string;
  stop_reason?: string | null;
  max_steps?: number;
  max_credits?: number;
  steps_completed?: number;
  credits?: {
    max_credits?: number;
    held?: number;
    charged?: number;
    refunded?: number;
  };
  credits_held?: number;
  credits_charged?: number;
  final_summary?: string | AgentFinalSummary | null;
  executive_summary?: string | null;
  key_findings?: string[];
  attribution_summary?: string | null;
  recommended_actions?: string[];
  steps?: AgentRunStep[];
  created_at?: string | null;
  completed_at?: string | null;
  finished_at?: string | null;
  [key: string]: unknown;
}

export interface WebhookEndpoint {
  id: string;
  endpoint_id?: string;
  url: string;
  events: string[];
  description?: string;
  active: boolean;
  secret?: string;
  secret_prefix?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CreateWebhookRequest {
  url: string;
  events: string[];
  description?: string;
}

export interface UpdateWebhookRequest {
  url?: string;
  events?: string[];
  description?: string;
  active?: boolean;
}

export interface SseEvent<T = Record<string, unknown>> {
  event: string;
  data: T;
  id?: string;
}

export interface SanitizedReportModelRow {
  platform: string;
  mentionRate?: number | null;
  recommendationRate?: number | null;
  topPickRate?: number | null;
  status?: string;
  summary?: string;
}

export interface SanitizedEvidenceItem {
  question: string;
  platform: string;
  brandStatus?: string;
  competitorsMentioned?: string[];
  answer: string;
  citations: Array<{ url: string; domain: string; title?: string; kind?: string }>;
}

export interface SanitizedReportPayload {
  schemaVersion: "niubigeo-report/v1";
  exportedAt: string;
  target: string;
  brandName: string;
  sourceMode: "live" | "showcase";
  summary: {
    mentionRate: number | null;
    recommendationRate: number | null;
    topPickRate: number | null;
    modelsTested: number;
    answersAnalyzed: number;
    competitorsFound: number;
    thirdPartyCitations: number;
  };
  platforms: SanitizedReportModelRow[];
  competitors: Array<{ name: string; domain?: string; sharePct?: number | null; mentions?: number }>;
  citations: Array<{ url: string; domain: string; title?: string; kind?: string; mentions?: number }>;
  evidence: SanitizedEvidenceItem[];
}

// ---- Find Your Customers (Lead Finder & 1v1 Outreach) ----

export type LeadChannelType = "managed" | "custom_domain";
export type LeadDeliveryMode = "review_first" | "auto_send";
export type LeadTierId = "standard" | "high" | string;

export interface LeadFinderTierOption {
  id: LeadTierId;
  credits_per_lead: number;
  name: string;
  summary: string;
}

export interface LeadFinderBoundBrand {
  brand_name: string;
  domain: string;
  official_url: string;
}

export interface LeadFinderItem {
  slot: number;
  locked: boolean;
  company_profile?: string;
  masked_domain?: string;
  masked_contact?: string;
  company_hint?: string;
  company_name?: string | null;
  website_url?: string | null;
  website_host?: string | null;
  country_code: string;
  country_label: string;
  industry: string;
  potential_demand: string;
  public_contact?: string | null;
  has_verified_contact?: boolean;
  decision_maker?: string | null;
  intent_signal?: string | null;
  source_platform: string;
  source_url?: string | null;
  verified_at?: string;
  verification_label: string;
  match_reason: string;
}

export interface LeadFinderIcp {
  summary?: string;
  target_industry?: string;
  buyer_audience?: string;
  target_countries?: string[];
  target_country_labels?: string[];
  country_source?: string;
  excluded_competitors?: string[];
}

export interface LeadFinderCardPayload {
  order_id: string;
  status: "NEEDS_ANCHOR" | "PREVIEW" | "UNLOCKING" | "SETTLED" | "FAILED" | string;
  redaction_policy?: string;
  bound_brands?: LeadFinderBoundBrand[];
  example_prompts?: string[];
  brand_name?: string;
  brand_domain?: string;
  query_text?: string;
  icp?: LeadFinderIcp;
  tier: string;
  unit_credits: number;
  requested_count: number;
  matched_pool_estimate: number;
  valid_delivered_count: number;
  credits_charged: number;
  credits_refunded: number;
  tiers: LeadFinderTierOption[];
  items: LeadFinderItem[];
  export_xlsx_url?: string | null;
  export_csv_url?: string | null;
}

export interface DiscoverLeadsRequest {
  query: string;
  locale?: string;
  brand_domain?: string;
  target_countries?: string[];
  max_credits?: number;
}

export interface UnlockLeadOrderRequest {
  tier?: LeadTierId;
  requested_count?: number;
  locale?: string;
}

export interface LeadPoolRow {
  id: number;
  order_id: string;
  company_name: string;
  website_url: string;
  website_host: string;
  country_code: string;
  country_label_zh?: string;
  country_label_en?: string;
  location_raw?: string;
  industry: string;
  match_reason: string;
  intent_signal?: string;
  public_contact: string;
  has_valid_email: boolean;
  decision_maker?: string;
  outreach_status: string;
  last_outreach_at?: string | null;
  unlocked_at: string;
}

export interface LeadPoolResponse {
  plan_tier: string;
  outreach_eligible: boolean;
  credits_balance: number;
  account_email?: string;
  account_name?: string;
  seller_brand?: {
    brand_name?: string;
    brand_domain?: string;
    category?: string;
    one_liner?: string;
  };
  pricing: {
    managed_credits: number;
    custom_domain_credits: number;
    managed_daily_cap?: number;
    managed_used_today?: number;
    custom_daily_cap?: number;
    custom_used_today?: number;
    daily_cap: number;
    used_today: number;
    plus_daily_cap?: number;
    pro_daily_cap?: number;
  };
  channel_summary?: {
    verified_custom_domains: number;
    verified_reply_identities: number;
    managed_paused: boolean;
    managed_pause_reason?: string;
  };
  filters: {
    countries: string[];
    industries: string[];
  };
  total_unlocked: number;
  leads: LeadPoolRow[];
}

export interface LeadDnsRecord {
  purpose: string;
  type: string;
  host: string;
  value: string;
  priority?: number | null;
  ttl?: string;
  status: string;
}

export interface LeadCustomDomainRow {
  id: string;
  domain: string;
  from_name: string;
  from_local_part: string;
  status: string;
  dns_records: LeadDnsRecord[];
  daily_limit: number;
  sent_today: number;
  last_verified_at?: string | null;
  created_at: string;
}

export interface LeadReplyIdentityRow {
  id: string;
  email: string;
  sender_name: string;
  company_name: string;
  verified: boolean;
  verified_at?: string | null;
}

export interface LeadChannelsResponse {
  plan_tier: string;
  outreach_eligible: boolean;
  account_email?: string;
  account_name?: string;
  daily_quota?: {
    managed_daily_cap?: number;
    managed_used_today?: number;
    managed_remaining?: number;
    custom_daily_cap?: number;
    custom_used_today?: number;
    custom_remaining?: number;
    daily_cap: number;
    used_today: number;
    remaining: number;
  };
  managed_channel: {
    unit_credits: number;
    daily_cap: number;
    used_today: number;
    paused: boolean;
    pause_reason?: string;
    pool_active_count?: number;
    reply_identities: LeadReplyIdentityRow[];
  };
  custom_channel: {
    unit_credits: number;
    daily_cap?: number;
    used_today?: number;
    domains: LeadCustomDomainRow[];
  };
}

export interface LeadOutreachDraftItem {
  lead_item_id?: number | null;
  recipient_email: string;
  company_name?: string;
  website_host?: string;
  country_code?: string;
  subject: string;
  body_text: string;
}

export interface GenerateLeadDraftsRequest {
  lead_item_ids: number[];
  sender_name?: string;
  seller_pitch?: string;
  locale?: string;
}

export interface GenerateLeadDraftsResponse {
  drafts: LeadOutreachDraftItem[];
  count?: number;
  [key: string]: unknown;
}

export interface LeadOutreachJobRow {
  id: string;
  recipient_email: string;
  recipient_company: string;
  recipient_domain: string;
  recipient_industry?: string;
  recipient_evidence?: string;
  subject: string;
  body_text?: string;
  channel_type: string;
  from_address: string;
  reply_to_email: string;
  unit_credits: number;
  credit_refunded: boolean;
  refund_reason?: string;
  status: string;
  scheduled_for?: string | null;
  sent_at?: string | null;
  delivered_at?: string | null;
  bounced_at?: string | null;
}

export interface LeadCampaignRow {
  id: string;
  name: string;
  channel_type: string;
  delivery_mode?: LeadDeliveryMode;
  brief_pitch?: string;
  goal_action?: string;
  reply_to_email: string;
  sender_name: string;
  unit_credits: number;
  total_recipients: number;
  drafting_count?: number;
  ready_count?: number;
  queued_count: number;
  delivered_count: number;
  opened_count: number;
  bounced_count: number;
  credits_charged: number;
  credits_refunded: number;
  status: string;
  published_at?: string | null;
  created_at: string;
  jobs: LeadOutreachJobRow[];
}

export interface LeadCampaignsResponse {
  summary: {
    drafting?: number;
    ready_for_review?: number;
    queued: number;
    sent: number;
    delivered: number;
    opened_or_replied: number;
    bounced_refunded: number;
    credits_refunded: number;
  };
  campaigns: LeadCampaignRow[];
}

export interface LeadOverviewResponse {
  pool: LeadPoolResponse;
  channels: LeadChannelsResponse;
  campaigns: LeadCampaignsResponse;
}

export interface CreateLeadCampaignRequest {
  name?: string;
  channel_type?: LeadChannelType;
  sender_domain_id?: string | null;
  reply_to_email?: string;
  sender_name?: string;
  drafts: LeadOutreachDraftItem[];
  locale?: string;
  fast_dispatch?: boolean;
}

export interface SubmitLeadOutreachOrderRequest {
  lead_item_ids: number[];
  channel_type?: LeadChannelType;
  sender_domain_id?: string | null;
  reply_to_email?: string;
  sender_name?: string;
  brief_pitch: string;
  goal_action?: string;
  delivery_mode?: LeadDeliveryMode;
  name?: string;
  locale?: string;
}

export interface UpdateLeadJobRequest {
  subject: string;
  body_text: string;
}

export interface RequestReplyOtpRequest {
  email: string;
  sender_name?: string;
  company_name?: string;
  locale?: string;
}

export interface ConfirmReplyOtpRequest {
  email: string;
  code: string;
}

export interface BindLeadDomainRequest {
  domain: string;
  from_name?: string;
  from_local_part?: string;
}
