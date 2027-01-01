import { describe, expect, it } from "vitest";
import {
  HttpTransport,
  NiubiGEOClient,
  NiubiGEOError,
  aggregateAnalyticsFallback,
  escapeCsvCell,
  exportReportCsv,
  exportReportHtml,
  exportReportJson,
  exportReportMarkdown,
  maskApiKey,
  normalizeLiveReport,
  parseSseStream,
  parseTarget,
  sanitizePublicPayload,
  type SanitizedReportPayload,
} from "../../src/sdk/index.js";

function makeStream(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const c of chunks) {
        controller.enqueue(encoder.encode(c));
      }
      controller.close();
    },
  });
}

describe("parseTarget", () => {
  it("classifies enterprise domains and URLs", () => {
    const a = parseTarget("acme.com");
    expect(a.kind).toBe("website");
    expect(a.domain).toBe("acme.com");
    expect(a.url).toBe("https://acme.com");

    const b = parseTarget("https://www.posthog.com/pricing");
    expect(b.kind).toBe("website");
    expect(b.domain).toBe("posthog.com");
  });

  it("classifies GitHub repository slugs and URLs", () => {
    const a = parseTarget("Albert-Weasker/niubigeo");
    expect(a.kind).toBe("opensource_repo");
    expect(a.repoSlug).toBe("Albert-Weasker/niubigeo");
    expect(a.url).toBe("https://github.com/Albert-Weasker/niubigeo");

    const b = parseTarget("https://github.com/PostHog/posthog.git");
    expect(b.kind).toBe("opensource_repo");
    expect(b.repoSlug).toBe("PostHog/posthog");
  });
});

describe("sanitizePublicPayload & report exporters", () => {
  it("strips internal cost/prompt fields and redacts ngk_ keys", () => {
    const dirty = {
      brand: "Acme",
      cost_usd: 1.23,
      internal_raw_cost_usd: 0.45,
      system_prompt: "SECRET",
      api_key: "ngk_live_1234567890abcdef",
      note: "Do not leak ngk_live_abcdef1234567890 or Bearer abcdef1234567890",
      nested: { margin: 0.4, ok: true },
    };
    const clean = sanitizePublicPayload(dirty) as Record<string, unknown>;
    expect(clean.cost_usd).toBeUndefined();
    expect(clean.internal_raw_cost_usd).toBeUndefined();
    expect(clean.system_prompt).toBeUndefined();
    expect(clean.api_key).toBeUndefined();
    expect((clean.nested as Record<string, unknown>).margin).toBeUndefined();
    expect((clean.nested as Record<string, unknown>).ok).toBe(true);
    expect(String(clean.note)).not.toContain("ngk_live_abcdef");
    expect(String(clean.note)).not.toContain("Bearer abcdef1234567890");
    expect(maskApiKey("ngk_live_1234567890abcd")).toBe("ngk_live_••••abcd");
  });

  it("exports zero-key offline HTML, Markdown, CSV, and JSON reports", () => {
    const sample: SanitizedReportPayload = {
      schemaVersion: "niubigeo-report/v1",
      exportedAt: "2026-12-21T00:00:00Z",
      target: "posthog.com",
      brandName: "PostHog",
      sourceMode: "live",
      summary: {
        mentionRate: 85.5,
        recommendationRate: 62.0,
        topPickRate: 40.0,
        modelsTested: 2,
        answersAnalyzed: 1,
        competitorsFound: 1,
        thirdPartyCitations: 1,
      },
      platforms: [{ platform: "ChatGPT", mentionRate: 90, recommendationRate: 70, topPickRate: 45, status: "completed" }],
      competitors: [{ name: "Amplitude", domain: "amplitude.com", mentions: 3, sharePct: 75 }],
      citations: [{ url: "https://splunk.com/blog/flags", domain: "splunk.com", title: "Feature Flags", kind: "provider_citation" }],
      evidence: [
        {
          question: "Best open-source product analytics",
          platform: "ChatGPT",
          brandStatus: "recommended",
          competitorsMentioned: ["Amplitude"],
          answer: "PostHog is recommended. token=ngk_live_SUPERSECRETKEY12345",
          citations: [{ url: "https://splunk.com/blog/flags", domain: "splunk.com" }],
        },
      ],
    };

    const html = exportReportHtml(sample);
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("Generated with NiubiGEO");
    expect(html).not.toContain("ngk_live_SUPERSECRETKEY12345");

    const md = exportReportMarkdown(sample);
    expect(md).toContain("# AI Visibility Report");
    expect(md).toContain("Generated with NiubiGEO · https://niubigeo.ai");
    expect(md).not.toContain("ngk_live_SUPERSECRETKEY12345");

    const csv = exportReportCsv(sample);
    expect(csv).toContain("posthog.com");
    expect(csv).not.toContain("ngk_live_SUPERSECRETKEY12345");

    const json = exportReportJson(sample);
    expect(json).not.toContain("ngk_live_SUPERSECRETKEY12345");
  });

  it("neutralizes CSV formula injection prefixes in escapeCsvCell and exportReportCsv", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell("-2+3")).toBe("'-2+3");
    expect(escapeCsvCell("@SUM(1+1)")).toBe("'@SUM(1+1)");
    expect(escapeCsvCell("  =1+1")).toBe("'  =1+1");
    expect(escapeCsvCell("\t=1+1")).toBe("'\t=1+1");
    expect(escapeCsvCell("\r=1+1")).toBe("\"\'\r=1+1\"");
    expect(escapeCsvCell('=HYPERLINK("https://evil.example","Click, here")')).toBe(
      '"\'=HYPERLINK(""https://evil.example"",""Click, here"")"'
    );
    expect(escapeCsvCell("posthog.com")).toBe("posthog.com");
    expect(escapeCsvCell("https://example.com?a=1&b=2")).toBe("https://example.com?a=1&b=2");
    expect(escapeCsvCell('hello, "world"')).toBe('"hello, ""world"""');

    const report: SanitizedReportPayload = {
      schemaVersion: "niubigeo-report/v1",
      exportedAt: "2026-12-28T00:00:00Z",
      target: "posthog.com",
      brandName: "+PostHog",
      sourceMode: "live",
      summary: {
        mentionRate: 50,
        recommendationRate: 40,
        topPickRate: 20,
        modelsTested: 1,
        answersAnalyzed: 1,
        competitorsFound: 2,
        thirdPartyCitations: 0,
      },
      platforms: [],
      competitors: [],
      citations: [],
      evidence: [
        {
          question: "-Best analytics tool?",
          platform: "chatgpt",
          brandStatus: "@recommended",
          competitorsMentioned: ["=IMPORTXML(\"https://evil.example\",\"//a\")", "Amplitude"],
          answer: '  =HYPERLINK("https://evil.example","Open, now")',
          citations: [],
        },
      ],
    };

    const csv = exportReportCsv(report);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("'+PostHog");
    expect(lines[1]).toContain("'-Best analytics tool?");
    expect(lines[1]).toContain("'@recommended");
    expect(lines[1]).toContain('"\'=IMPORTXML(""https://evil.example"",""//a""); Amplitude"');
    expect(lines[1]).toContain('"\' =HYPERLINK(""https://evil.example"",""Open, now"")"');
  });
});

describe("parseSseStream", () => {
  it("parses chunked multi-line SSE frames accurately", async () => {
    const stream = makeStream([
      ": keepalive\n\nevent: step_started\nid: 1\ndata: {\"step\":1,",
      "\"tool_name\":\"get_brand_context\"}\n\nevent: completed\ndata: {\"status\":\"completed\"}\n\n",
    ]);
    const events = [];
    for await (const ev of parseSseStream(stream)) {
      events.push(ev);
    }
    expect(events).toHaveLength(2);
    expect(events[0]?.event).toBe("step_started");
    expect(events[0]?.id).toBe("1");
    expect(events[0]?.data).toEqual({ step: 1, tool_name: "get_brand_context" });
    expect(events[1]?.event).toBe("completed");
  });
});

describe("NiubiGEOClient HTTP & CORS hygiene", () => {
  it("uses only CORS-whitelisted headers and auto-adds Idempotency-Key on POST", async () => {
    const seenHeaders: Record<string, string>[] = [];
    const mockFetch: typeof fetch = async (_input, init) => {
      const h = (init?.headers ?? {}) as Record<string, string>;
      seenHeaders.push(h);
      return new Response(JSON.stringify({ created: true, brand: { brand_id: "b1", brand_name: "Acme", root_domain: "acme.com" } }), {
        status: 201,
        headers: { "Content-Type": "application/json", "X-Request-Id": "req_1" },
      });
    };

    const client = new NiubiGEOClient({
      apiKey: "ngk_live_test_1234567890",
      baseUrl: "https://api.niubigeo.ai/v1",
      fetchImpl: mockFetch,
    });
    expect(client.baseUrl).toBe("https://api.niubigeo.ai");

    await client.createBrand({ brand_name: "Acme", domain: "acme.com" });
    expect(seenHeaders).toHaveLength(1);
    const hdr = seenHeaders[0]!;
    expect(hdr["Authorization"]).toBe("Bearer ngk_live_test_1234567890");
    expect(hdr["Idempotency-Key"]).toMatch(/^ng_/);
    // Must not send disallowed CORS headers
    expect(hdr["X-Client-Version"]).toBeUndefined();
    expect(hdr["X-NiubiGEO-Client"]).toBeUndefined();
  });

  it("applies the request timeout even when the caller passes an AbortSignal", async () => {
    const hangingFetch: typeof fetch = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
          { once: true }
        );
      });

    const transport = new HttpTransport({ fetchImpl: hangingFetch, defaultTimeoutMs: 25 });
    const caller = new AbortController();
    await expect(
      transport.requestJson({ method: "GET", path: "/v1/me", signal: caller.signal })
    ).rejects.toMatchObject({ name: "NiubiGEOError", status: 408, code: "request_aborted" });

    // Caller cancellation still wins when it fires before a long timeout.
    const slowTransport = new HttpTransport({ fetchImpl: hangingFetch, defaultTimeoutMs: 60_000 });
    const canceller = new AbortController();
    const pending = slowTransport.requestJson({ method: "GET", path: "/v1/me", signal: canceller.signal });
    canceller.abort();
    await expect(pending).rejects.toMatchObject({ name: "NiubiGEOError", status: 408, code: "request_aborted" });
  });

  it("keeps caller AbortSignal wired for SSE cancellation after response headers arrive", async () => {
    let seenSignal: AbortSignal | null | undefined;
    const sseFetch: typeof fetch = async (_input, init) => {
      seenSignal = init?.signal;
      const encoder = new TextEncoder();
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode('event: progress\ndata: {"step":1}\n\n'));
        },
      });
      return new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
    };

    const transport = new HttpTransport({ fetchImpl: sseFetch, defaultTimeoutMs: 30 });
    const caller = new AbortController();
    const res = await transport.rawFetch({
      method: "GET",
      path: "/v1/agent/runs/ar_1/events",
      accept: "text/event-stream",
      signal: caller.signal,
    });

    // Timeout must NOT cut off the SSE stream after headers have arrived.
    await new Promise((r) => setTimeout(r, 60));
    expect(seenSignal?.aborted).toBe(false);

    const events: Array<{ event: string; data: Record<string, unknown> }> = [];
    const readerDone = (async () => {
      for await (const ev of parseSseStream(res.body!, caller.signal)) {
        events.push(ev);
        if (events.length === 1) {
          caller.abort();
        }
      }
    })();

    await readerDone;
    expect(events).toEqual([{ event: "progress", data: { step: 1 } }]);
    expect(seenSignal?.aborted).toBe(true);
  });

  it("raises structured NiubiGEOError on API errors", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          error: { code: "insufficient_credits", message: "Top up required", retryable: false, request_id: "req_err" },
        }),
        { status: 402, headers: { "Content-Type": "application/json" } }
      );
    const client = new NiubiGEOClient({ apiKey: "ngk_live_x", fetchImpl: mockFetch });
    await expect(client.getMe()).rejects.toMatchObject({
      name: "NiubiGEOError",
      status: 402,
      code: "insufficient_credits",
      requestId: "req_err",
    });
    await expect(client.getMe()).rejects.toBeInstanceOf(NiubiGEOError);
  });

  it("falls back to client-side dual-track aggregation if /v1/usage/analytics returns 404", async () => {
    const nowIso = new Date().toISOString();
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("/v1/usage/analytics")) {
        return new Response(JSON.stringify({ error: { code: "not_found", message: "Not found" } }), { status: 404 });
      }
      if (url.includes("/v1/usage/logs")) {
        return new Response(
          JSON.stringify({
            logs: [{ method: "POST", route: "/v1/context/profile", status_code: 200, credits_settled: 0, credits_held: 0, created_at: nowIso }],
          }),
          { status: 200 }
        );
      }
      if (url.includes("/v1/agent/runs")) {
        return new Response(
          JSON.stringify({ runs: [{ agent_run_id: "ar_1", goal: "test", status: "completed", credits_charged: 12, created_at: nowIso }] }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          ledger: [
            { kind: "charge", stage: "probe", delta: -8, created_at: nowIso },
            { kind: "charge", stage: "agent_run", delta: -12, created_at: nowIso },
          ],
          count: 2,
        }),
        { status: 200 }
      );
    };

    const client = new NiubiGEOClient({ apiKey: "ngk_live_x", fetchImpl: mockFetch });
    const res = await client.getUsageAnalytics({ period: "weekly", track: "all" });
    expect(res.source).toBe("client_aggregated");
    expect(res.overview.api_spend.credits).toBe(8);
    expect(res.overview.agent_spend.credits).toBe(12);
    expect(res.overview.cache_hit_rate.rate).toBe(100);
    expect(res.timeseries).toHaveLength(7);
  });

  it("normalizes live report responses cleanly", () => {
    const normalized = normalizeLiveReport({
      brand_name: "PostHog",
      brand_domain: "posthog.com",
      intelligence: {
        executive_summary: { kpis: { mention_rate: 0.75, recommendation_rate: 0.5, top_pick_rate: 0.25 } },
        platform_breakdown: [{ platform: "chatgpt", mention_rate: 0.8, recommendation_rate: 0.6 }],
        competitors: [{ name: "Amplitude", domain: "amplitude.com", share_pct: 60 }],
        citations: [{ url: "https://news.ycombinator.com/item?id=1", title: "HN" }],
        observations: [{ question: "Best analytics", platform: "chatgpt", answer: "Use PostHog", citations: [] }],
      },
    });
    expect(normalized.summary.mentionRate).toBe(75);
    expect(normalized.summary.recommendationRate).toBe(50);
    expect(normalized.summary.topPickRate).toBe(25);
    expect(normalized.competitors[0]?.name).toBe("Amplitude");
    expect(normalized.citations[0]?.domain).toBe("news.ycombinator.com");
  });

  it("does not substitute mentionRate when recommendationRate is missing", () => {
    const normalized = normalizeLiveReport({
      brand_name: "Acme",
      brand_domain: "acme.com",
      intelligence: {
        executive_summary: { kpis: { mention_rate: 80, recommendation_rate: null } },
      },
    });
    expect(normalized.summary.mentionRate).toBe(80);
    expect(normalized.summary.recommendationRate).toBeNull();
  });

  it("computes empty fallback analytics cleanly", () => {
    const empty = aggregateAnalyticsFallback({ period: "daily", track: "all", logs: [], agentRuns: [], ledger: [] });
    expect(empty.timeseries).toHaveLength(24);
    expect(empty.overview.requests.total).toBe(0);
  });

  it("covers full /v1/leads/* Find Your Customers & 1v1 Outreach SDK endpoints", async () => {
    const calls: Array<{ method: string; path: string; body?: unknown }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const u = new URL(String(input));
      const method = (init?.method ?? "GET").toUpperCase();
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path: `${u.pathname}${u.search}`, body });

      if (u.pathname.endsWith("/export")) {
        return new Response(new Uint8Array([80, 75, 3, 4, 1, 2, 3]), {
          status: 200,
          headers: {
            "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "Content-Disposition": 'attachment; filename="niubigeo-leads-lf_1.xlsx"',
          },
        });
      }
      if (u.pathname === "/v1/leads/discover") {
        return new Response(
          JSON.stringify({
            order_id: "lf_1",
            status: "PREVIEW",
            tier: "standard",
            unit_credits: 5,
            requested_count: 25,
            matched_pool_estimate: 40,
            valid_delivered_count: 0,
            credits_charged: 0,
            credits_refunded: 0,
            tiers: [],
            items: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (u.pathname === "/v1/leads/orders/lf_1/unlock") {
        return new Response(
          JSON.stringify({
            order_id: "lf_1",
            status: "SETTLED",
            tier: "high",
            unit_credits: 15,
            requested_count: 10,
            matched_pool_estimate: 40,
            valid_delivered_count: 9,
            credits_charged: 135,
            credits_refunded: 15,
            tiers: [],
            items: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ ok: true, drafts: [], leads: [], campaigns: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const client = new NiubiGEOClient({ apiKey: "ngk_live_leads_test", fetchImpl: mockFetch });

    const preview = await client.discoverLeads({ query: "posthog.com", locale: "en" });
    expect(preview.order_id).toBe("lf_1");

    await client.getLeadOrder("lf_1", { locale: "en" });
    const settled = await client.unlockLeadOrder("lf_1", { tier: "high", requested_count: 10 });
    expect(settled.valid_delivered_count).toBe(9);
    expect(settled.credits_refunded).toBe(15);

    const exported = await client.exportLeadOrder("lf_1", "xlsx");
    expect(exported.filename).toBe("niubigeo-leads-lf_1.xlsx");
    expect(Array.from(exported.bytes.slice(0, 4))).toEqual([80, 75, 3, 4]);

    await client.getLeadsOverview({ limit: 100 });
    await client.listLeadPool({ country: "US", industry: "SaaS", search: "north" });
    await client.generateLeadDrafts({ lead_item_ids: [101, 102], seller_pitch: "Pitch" });
    await client.listLeadCampaigns({ limit: 10 });
    await client.createLeadCampaign({
      channel_type: "managed",
      reply_to_email: "sales@acme.com",
      drafts: [{ recipient_email: "a@b.com", subject: "Hi", body_text: "Hello from Acme team." }],
    });
    await client.submitLeadOutreachOrder({
      lead_item_ids: [101],
      brief_pitch: "All-in-one product analytics",
      delivery_mode: "review_first",
    });
    await client.updateLeadCampaignJob("cmp_1", "job_1", { subject: "New", body_text: "Updated body text here." });
    await client.excludeLeadCampaignJob("cmp_1", "job_1");
    await client.launchLeadCampaign("cmp_1", { fast_dispatch: true });
    await client.cancelLeadCampaign("cmp_1");
    await client.listLeadChannels();
    await client.requestReplyIdentityOtp({ email: "sales@acme.com", sender_name: "Alex" });
    await client.confirmReplyIdentityOtp({ email: "sales@acme.com", code: "123456" });
    await client.bindLeadSenderDomain({ domain: "outreach.acme.com", from_local_part: "hello" });
    await client.verifyLeadSenderDomain("dom_1");
    await client.deleteLeadSenderDomain("dom_1");

    expect(calls.map((c) => `${c.method} ${c.path.split("?")[0]}`)).toEqual([
      "POST /v1/leads/discover",
      "GET /v1/leads/orders/lf_1",
      "POST /v1/leads/orders/lf_1/unlock",
      "GET /v1/leads/orders/lf_1/export",
      "GET /v1/leads/overview",
      "GET /v1/leads/pool",
      "POST /v1/leads/drafts/generate",
      "GET /v1/leads/campaigns",
      "POST /v1/leads/campaigns",
      "POST /v1/leads/orders",
      "PATCH /v1/leads/campaigns/cmp_1/jobs/job_1",
      "POST /v1/leads/campaigns/cmp_1/jobs/job_1/exclude",
      "POST /v1/leads/campaigns/cmp_1/launch",
      "POST /v1/leads/campaigns/cmp_1/cancel",
      "GET /v1/leads/channels",
      "POST /v1/leads/reply-identities/request-otp",
      "POST /v1/leads/reply-identities/confirm-otp",
      "POST /v1/leads/domains",
      "POST /v1/leads/domains/dom_1/verify",
      "DELETE /v1/leads/domains/dom_1",
    ]);
  });
});
