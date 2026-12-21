import { buildSanitizedReport, type SanitizedReportPayload } from "../../sdk/index.js";
import manifestRaw from "./index.json";

export interface ShowcaseIndexItem {
  id: string;
  domain: string;
  brandName: string;
  category: { en: string; "zh-CN": string; "pt-BR": string };
  language: string;
  recordedAt: string;
  summary: {
    mentionRate: number;
    topPickRate: number;
    modelsTested: number;
    recognizedModels: number;
    probesAnalyzed: number;
    competitorsFound: number;
    thirdPartyCitations: number;
  };
}

export interface ShowcaseCaseDoc extends ShowcaseIndexItem {
  models: Array<{
    model: string;
    displayName: string;
    webSearch: boolean;
    status: string;
    recognition: string;
    recognizedBrand: string | null;
    businessSummary: string | null;
    productCategory: string | null;
    competitors: Array<{ name: string; domain: string }>;
    keywords: string[];
    citations: Array<{ url: string; domain: string; title: string; kind: string; isThirdParty: boolean }>;
    rawAnswer: string;
  }>;
  competitors: Array<{ name: string; domain: string; models: string[]; modelCount: number }>;
  citations: Array<{ url: string; domain: string; title: string; kind: string; models: string[] }>;
  probes: Array<{
    keyword: string;
    model: string;
    webSearch: boolean;
    brandMentioned: boolean;
    brandRecommended: boolean;
    competitorsMentioned: string[];
    citations: Array<{ url: string; domain: string; title: string; kind: string; isThirdParty: boolean }>;
    rawAnswer: string;
  }>;
}

const caseModules = import.meta.glob<ShowcaseCaseDoc>("./R*.json", { eager: true, import: "default" });

export const SHOWCASE_INDEX: ShowcaseIndexItem[] = manifestRaw as ShowcaseIndexItem[];

export function getShowcaseCase(id: string): ShowcaseCaseDoc | null {
  const direct = caseModules[`./${id}.json`];
  return direct ?? null;
}

export function showcaseToSanitizedReport(doc: ShowcaseCaseDoc): SanitizedReportPayload {
  const totalModels = Math.max(doc.models.length, 1);

  const evidenceFromModels = doc.models.map((m) => ({
    question: `Domain recognition · ${doc.domain}${m.webSearch ? " (web search)" : " (offline)"}`,
    platform: m.displayName,
    brandStatus: m.recognition,
    competitorsMentioned: m.competitors.map((c) => c.name),
    answer: m.businessSummary ? `${m.businessSummary}\n\n${m.rawAnswer}` : m.rawAnswer,
    citations: m.citations.map((c) => ({
      url: c.url,
      domain: c.domain,
      title: c.title || undefined,
      kind: c.kind,
    })),
  }));

  const evidenceFromProbes = doc.probes.map((p) => ({
    question: `Unbranded keyword · ${p.keyword}${p.webSearch ? " (web search)" : " (offline)"}`,
    platform: p.model,
    brandStatus: p.brandRecommended ? "recommended" : p.brandMentioned ? "mentioned" : "not_mentioned",
    competitorsMentioned: p.competitorsMentioned,
    answer: p.rawAnswer,
    citations: p.citations.map((c) => ({
      url: c.url,
      domain: c.domain,
      title: c.title || undefined,
      kind: c.kind,
    })),
  }));

  return buildSanitizedReport({
    schemaVersion: "niubigeo-report/v1",
    exportedAt: doc.recordedAt,
    target: doc.domain,
    brandName: doc.brandName,
    sourceMode: "showcase",
    summary: {
      mentionRate: doc.summary.mentionRate,
      recommendationRate: doc.summary.mentionRate,
      topPickRate: doc.summary.topPickRate,
      modelsTested: doc.summary.modelsTested,
      answersAnalyzed: evidenceFromModels.length + evidenceFromProbes.length,
      competitorsFound: doc.competitors.length,
      thirdPartyCitations: doc.citations.length,
    },
    platforms: doc.models.map((m) => ({
      platform: `${m.displayName}${m.webSearch ? " · Web" : ""}`,
      mentionRate: m.recognition === "recognized" ? 100 : 0,
      recommendationRate: m.recognition === "recognized" ? 100 : 0,
      topPickRate: null,
      status: m.recognition,
      summary: m.businessSummary
        ? m.businessSummary.length > 150
          ? `${m.businessSummary.slice(0, 148).replace(/\s+\S*$/, "")}…`
          : m.businessSummary
        : undefined,
    })),
    competitors: doc.competitors.map((c) => ({
      name: c.name,
      domain: c.domain || undefined,
      mentions: c.modelCount,
      sharePct: Number(((c.modelCount / totalModels) * 100).toFixed(1)),
    })),
    citations: doc.citations.map((c) => ({
      url: c.url,
      domain: c.domain,
      title: c.title || undefined,
      kind: c.kind,
      mentions: c.models.length,
    })),
    evidence: [...evidenceFromProbes, ...evidenceFromModels],
  });
}
