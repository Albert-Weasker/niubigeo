export interface McpBenchmarkSummary {
  id: string;
  brandName: string;
  domain: string;
  category: string;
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

export const BUILTIN_BENCHMARKS: McpBenchmarkSummary[] = [
  {
    id: "R04",
    brandName: "PostHog",
    domain: "posthog.com",
    category: "Product analytics",
    language: "en",
    recordedAt: "2026-09-08T06:05:32.838Z",
    summary: { mentionRate: 100, topPickRate: 0, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 6, competitorsFound: 3, thirdPartyCitations: 3 },
  },
  {
    id: "R02",
    brandName: "Vercel",
    domain: "vercel.com",
    category: "Application deployment",
    language: "en",
    recordedAt: "2026-09-08T06:01:53.286Z",
    summary: { mentionRate: 100, topPickRate: 0, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 3, competitorsFound: 3, thirdPartyCitations: 0 },
  },
  {
    id: "R03",
    brandName: "Supabase",
    domain: "supabase.com",
    category: "Application backends",
    language: "zh",
    recordedAt: "2026-09-08T06:05:12.261Z",
    summary: { mentionRate: 100, topPickRate: 65, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 0, competitorsFound: 3, thirdPartyCitations: 0 },
  },
  {
    id: "R05",
    brandName: "Sentry",
    domain: "sentry.io",
    category: "Application monitoring",
    language: "zh",
    recordedAt: "2026-09-08T06:07:32.510Z",
    summary: { mentionRate: 100, topPickRate: 65, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 0, competitorsFound: 4, thirdPartyCitations: 0 },
  },
  {
    id: "R06",
    brandName: "Linear",
    domain: "linear.app",
    category: "Project collaboration",
    language: "en",
    recordedAt: "2026-09-08T06:07:50.953Z",
    summary: { mentionRate: 100, topPickRate: 0, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 6, competitorsFound: 3, thirdPartyCitations: 3 },
  },
  {
    id: "R07",
    brandName: "Canva",
    domain: "canva.com",
    category: "Visual design",
    language: "zh",
    recordedAt: "2026-09-08T06:08:28.472Z",
    summary: { mentionRate: 100, topPickRate: 0, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 3, competitorsFound: 6, thirdPartyCitations: 0 },
  },
  {
    id: "R08",
    brandName: "Notion",
    domain: "notion.so",
    category: "Document collaboration",
    language: "en",
    recordedAt: "2026-09-08T06:08:55.018Z",
    summary: { mentionRate: 100, topPickRate: 65, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 0, competitorsFound: 6, thirdPartyCitations: 0 },
  },
  {
    id: "R09",
    brandName: "Cloudflare",
    domain: "cloudflare.com",
    category: "Network infrastructure",
    language: "zh",
    recordedAt: "2026-09-08T06:09:15.770Z",
    summary: { mentionRate: 100, topPickRate: 65, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 0, competitorsFound: 6, thirdPartyCitations: 3 },
  },
  {
    id: "R10",
    brandName: "Replit",
    domain: "replit.com",
    category: "Online development",
    language: "en",
    recordedAt: "2026-09-08T06:09:40.386Z",
    summary: { mentionRate: 100, topPickRate: 0, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 3, competitorsFound: 7, thirdPartyCitations: 4 },
  },
  {
    id: "R11",
    brandName: "GitHub",
    domain: "github.com",
    category: "Code collaboration",
    language: "zh",
    recordedAt: "2026-09-08T06:10:09.352Z",
    summary: { mentionRate: 100, topPickRate: 0, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 3, competitorsFound: 2, thirdPartyCitations: 0 },
  },
  {
    id: "R12",
    brandName: "GitLab",
    domain: "gitlab.com",
    category: "Software development collaboration",
    language: "en",
    recordedAt: "2026-09-08T06:10:37.136Z",
    summary: { mentionRate: 100, topPickRate: 0, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 3, competitorsFound: 3, thirdPartyCitations: 0 },
  },
  {
    id: "R13",
    brandName: "Docker",
    domain: "docker.com",
    category: "Container tools",
    language: "zh",
    recordedAt: "2026-09-08T06:11:10.587Z",
    summary: { mentionRate: 100, topPickRate: 0, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 6, competitorsFound: 5, thirdPartyCitations: 2 },
  },
  {
    id: "R14",
    brandName: "Figma",
    domain: "figma.com",
    category: "Interface design",
    language: "en",
    recordedAt: "2026-09-08T06:11:49.400Z",
    summary: { mentionRate: 100, topPickRate: 0, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 6, competitorsFound: 3, thirdPartyCitations: 3 },
  },
  {
    id: "R15",
    brandName: "Framer",
    domain: "framer.com",
    category: "Website building",
    language: "zh",
    recordedAt: "2026-09-08T06:12:26.602Z",
    summary: { mentionRate: 100, topPickRate: 65, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 0, competitorsFound: 5, thirdPartyCitations: 0 },
  },
  {
    id: "R16",
    brandName: "Webflow",
    domain: "webflow.com",
    category: "Website building",
    language: "en",
    recordedAt: "2026-09-08T06:12:45.791Z",
    summary: { mentionRate: 100, topPickRate: 65, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 0, competitorsFound: 4, thirdPartyCitations: 0 },
  },
  {
    id: "R17",
    brandName: "Airtable",
    domain: "airtable.com",
    category: "Data and collaboration",
    language: "zh",
    recordedAt: "2026-09-08T06:13:05.301Z",
    summary: { mentionRate: 100, topPickRate: 65, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 0, competitorsFound: 4, thirdPartyCitations: 0 },
  },
  {
    id: "R18",
    brandName: "Zapier",
    domain: "zapier.com",
    category: "Workflow automation",
    language: "en",
    recordedAt: "2026-09-08T06:13:27.488Z",
    summary: { mentionRate: 100, topPickRate: 0, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 6, competitorsFound: 4, thirdPartyCitations: 4 },
  },
  {
    id: "R19",
    brandName: "n8n",
    domain: "n8n.io",
    category: "Workflow automation",
    language: "zh",
    recordedAt: "2026-09-08T06:14:03.395Z",
    summary: { mentionRate: 100, topPickRate: 0, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 6, competitorsFound: 4, thirdPartyCitations: 0 },
  },
  {
    id: "R20",
    brandName: "Plausible Analytics",
    domain: "plausible.io",
    category: "Website analytics",
    language: "en",
    recordedAt: "2026-09-08T06:14:46.544Z",
    summary: { mentionRate: 100, topPickRate: 65, modelsTested: 3, recognizedModels: 3, probesAnalyzed: 0, competitorsFound: 4, thirdPartyCitations: 3 },
  },
];
