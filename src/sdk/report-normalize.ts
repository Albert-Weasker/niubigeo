import { buildSanitizedReport } from "./report-export.js";
import type {
  SanitizedEvidenceItem,
  SanitizedReportModelRow,
  SanitizedReportPayload,
} from "./types.js";

function toPct(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  if (Number.isNaN(num)) return null;
  return num > 0 && num <= 1 ? Number((num * 100).toFixed(1)) : Number(num.toFixed(1));
}

function asArray(val: unknown): Array<Record<string, unknown>> {
  return Array.isArray(val) ? (val.filter((x) => x && typeof x === "object") as Array<Record<string, unknown>>) : [];
}

function asObj(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}

function cleanDomain(urlOrDomain: string): string {
  try {
    if (urlOrDomain.includes("://")) {
      return new URL(urlOrDomain).hostname.toLowerCase().replace(/^www\./, "");
    }
  } catch {
    // fallback
  }
  return urlOrDomain.toLowerCase().replace(/^www\./, "");
}

function normalizePlatformRows(rawPlatforms: unknown): SanitizedReportModelRow[] {
  if (Array.isArray(rawPlatforms)) {
    return asArray(rawPlatforms).map((p) => ({
      platform: String(p.platform ?? p.label ?? p.model ?? p.id ?? "Unknown"),
      mentionRate: toPct(p.mention_rate ?? p.mentionRate),
      recommendationRate: toPct(p.recommend_rate ?? p.recommendation_rate ?? p.rec_rate ?? p.recommendationRate),
      topPickRate: toPct(p.top_pick_rate ?? p.top1_rate ?? p.top_1_share ?? p.topPickRate),
      status: String(p.status ?? "completed"),
      summary: p.summary ? String(p.summary) : undefined,
    }));
  }
  if (rawPlatforms && typeof rawPlatforms === "object") {
    return Object.entries(rawPlatforms as Record<string, unknown>).map(([key, val]) => {
      const p = asObj(val);
      return {
        platform: String(p.label ?? p.platform ?? key),
        mentionRate: toPct(p.mention_rate ?? p.mentionRate),
        recommendationRate: toPct(p.recommend_rate ?? p.recommendation_rate ?? p.rec_rate ?? p.recommendationRate),
        topPickRate: toPct(p.top_pick_rate ?? p.top1_rate ?? p.top_1_share ?? p.topPickRate),
        status: String(p.status ?? "completed"),
        summary: p.summary ? String(p.summary) : undefined,
      };
    });
  }
  return [];
}

/**
 * Normalizes any live `/v1/runs/{id}/report` or `/v1/analyses/{id}` (+ Stage 2 probe samples)
 * into a unified sanitized `SanitizedReportPayload` for UI rendering, CLI tables, and offline exports.
 */
export function normalizeLiveReport(
  raw: Record<string, unknown>,
  fallback?: { target?: string; brandName?: string }
): SanitizedReportPayload {
  const reportObj = asObj(raw.report).intelligence || asObj(raw.report).brand_name ? asObj(raw.report) : raw;
  const intel = Object.keys(asObj(reportObj.intelligence)).length > 0 ? asObj(reportObj.intelligence) : reportObj;
  const exec =
    Object.keys(asObj(intel.executive_summary)).length > 0
      ? asObj(intel.executive_summary)
      : asObj(raw.summary);
  const metrics = asObj(raw.metrics);
  const kpis = Object.keys(asObj(exec.kpis)).length > 0 ? asObj(exec.kpis) : { ...exec, ...metrics };
  const brandObj = asObj(raw.brand);

  const brandName = String(
    brandObj.name ??
      raw.brand_name ??
      reportObj.brand_name ??
      intel.brand_name ??
      fallback?.brandName ??
      fallback?.target ??
      "Brand"
  );
  const rawTarget = String(
    brandObj.root_domain ??
      raw.brand_domain ??
      reportObj.brand_domain ??
      intel.brand_domain ??
      raw.domain ??
      fallback?.target ??
      brandName
  );
  const target =
    fallback?.target && fallback.target.startsWith("github.com/") && rawTarget === "github.com"
      ? fallback.target
      : rawTarget;

  // Platforms breakdown (supports both array and dict-by-platform from Stage 3b metrics.by_platform)
  const platforms =
    normalizePlatformRows(metrics.by_platform).length > 0
      ? normalizePlatformRows(metrics.by_platform)
      : normalizePlatformRows(intel.platform_breakdown).length > 0
        ? normalizePlatformRows(intel.platform_breakdown)
        : normalizePlatformRows(exec.by_platform).length > 0
          ? normalizePlatformRows(exec.by_platform)
          : normalizePlatformRows(raw.platforms ?? raw.by_platform);

  // Competitors (filter out own brand when present)
  const rawComps =
    asArray(intel.competitors).length > 0
      ? asArray(intel.competitors)
      : asArray(intel.competitive_intelligence).length > 0
        ? asArray(intel.competitive_intelligence)
        : asArray(raw.competitors).length > 0
          ? asArray(raw.competitors)
          : asArray(raw.top_competitors);

  const ownLower = brandName.trim().toLowerCase();
  const competitors = rawComps
    .filter((c) => !c.is_own_brand && String(c.name ?? c.brand_name ?? "").trim().toLowerCase() !== ownLower)
    .map((c) => ({
      name: String(c.name ?? c.brand_name ?? c.competitor_name ?? "Competitor"),
      domain: c.domain || c.root_domain ? String(c.domain ?? c.root_domain) : undefined,
      sharePct: toPct(c.recommend_rate ?? c.share_pct ?? c.recommendation_rate ?? c.mention_rate ?? c.share),
      mentions:
        c.recommended_count !== undefined
          ? Number(c.recommended_count)
          : c.mentions !== undefined
            ? Number(c.mentions)
            : c.mention_count !== undefined
              ? Number(c.mention_count)
              : undefined,
    }));

  // Third-party citations (supports Stage 3b `citations.top_third_party_sources` object and flat arrays)
  const citationsObj = asObj(raw.citations);
  const rawCites =
    asArray(citationsObj.top_third_party_sources).length > 0
      ? asArray(citationsObj.top_third_party_sources)
      : asArray(intel.citations).length > 0
        ? asArray(intel.citations)
        : asArray(intel.sources).length > 0
          ? asArray(intel.sources)
          : asArray(raw.citations).length > 0
            ? asArray(raw.citations)
            : asArray(raw.top_third_party_sources);

  const citations = rawCites
    .map((c) => {
      const url = String(c.url ?? c.href ?? (c.root_domain || c.domain ? `https://${c.root_domain ?? c.domain}` : ""));
      if (!url) return null;
      return {
        url,
        domain: cleanDomain(String(c.root_domain ?? c.domain ?? url)),
        title: c.title ? String(c.title) : undefined,
        kind: c.channel || c.kind || c.category ? String(c.channel ?? c.kind ?? c.category) : undefined,
        mentions:
          c.citation_count !== undefined
            ? Number(c.citation_count)
            : c.count !== undefined
              ? Number(c.count)
              : c.mentions !== undefined
                ? Number(c.mentions)
                : undefined,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  // Raw answer evidence (supports run report observations + Stage 2 probe samples with `annotations`)
  const rawObs =
    asArray(intel.observations).length > 0
      ? asArray(intel.observations)
      : asArray(intel.raw_evidence).length > 0
        ? asArray(intel.raw_evidence)
        : asArray(raw.observations).length > 0
          ? asArray(raw.observations)
          : asArray(raw.samples);

  const evidence: SanitizedEvidenceItem[] = rawObs.map((o) => {
    const rawC = asArray(o.citations).length > 0 ? asArray(o.citations) : asArray(o.annotations);
    const oCites = rawC
      .map((c) => {
        const u = String(c.url ?? c.href ?? "");
        return {
          url: u,
          domain: cleanDomain(String(c.root_domain ?? c.domain ?? u)),
          title: c.title ? String(c.title) : undefined,
          kind: c.channel || c.kind ? String(c.channel ?? c.kind) : undefined,
        };
      })
      .filter((c) => c.url);

    const comps = Array.isArray(o.competitors_mentioned)
      ? o.competitors_mentioned.map(String)
      : Array.isArray(o.competitors)
        ? o.competitors
            .map((c) => (typeof c === "string" ? c : String((c as Record<string, unknown>).name ?? "")))
            .filter(Boolean)
        : [];

    return {
      question: String(o.question ?? o.prompt ?? o.prompt_text ?? o.query ?? "Query"),
      platform: String(o.platform_label ?? o.platform ?? o.model ?? o.model_id ?? "AI"),
      brandStatus:
        o.brand_status || o.recommendation_tier || o.status
          ? String(o.brand_status ?? o.recommendation_tier ?? o.status)
          : undefined,
      competitorsMentioned: comps,
      answer: String(o.answer ?? o.response ?? o.response_text ?? o.raw_answer ?? o.text ?? ""),
      citations: oCites,
    };
  });

  const mentionRate = toPct(
    kpis.mention_rate ?? raw.mention_rate ?? reportObj.mention_rate ?? kpis.brand_mention_rate
  );
  const recommendationRate = toPct(
    kpis.recommend_rate ??
      kpis.recommendation_rate ??
      raw.recommend_rate ??
      raw.recommendation_rate ??
      reportObj.recommendation_rate ??
      kpis.brand_recommendation_rate ??
      raw.rec_rate
  );
  const topPickRate = toPct(
    kpis.top_pick_rate ?? kpis.top1_rate ?? kpis.top_1_share ?? raw.top_pick_rate ?? raw.top_1_share
  );

  return buildSanitizedReport({
    schemaVersion: "niubigeo-report/v1",
    exportedAt: String(raw.completed_at ?? raw.created_at ?? new Date().toISOString()),
    target,
    brandName,
    sourceMode: "live",
    summary: {
      mentionRate,
      recommendationRate: recommendationRate ?? mentionRate,
      topPickRate,
      modelsTested: platforms.length || new Set(evidence.map((e) => e.platform)).size,
      answersAnalyzed: evidence.length || Number(metrics.judged_samples ?? 0),
      competitorsFound: competitors.length,
      thirdPartyCitations: citations.length,
    },
    platforms,
    competitors,
    citations,
    evidence,
  });
}
