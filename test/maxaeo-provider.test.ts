import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { AnswerProvider, AnswerResult, ProviderDefinition, ProviderRunInput } from "../src/core/types.js";
import { hasProviderKey } from "../src/config/env.js";
import { PROVIDER_DEFINITIONS, PROVIDER_MODEL_CAPABILITIES, ProviderCatalog } from "../src/providers/catalog.js";
import { MaxaeoProvider, maxaeoModelCapabilities } from "../src/providers/maxaeo.js";
import { ProviderRequestError } from "../src/providers/provider-error.js";
import { runProviderWithRetry } from "../src/providers/provider-retry.js";
import { analysisModelFor, canAnalyze } from "../src/providers/provider-role.js";
import { DeterministicPlanBuilder } from "../src/planning/deterministic-plan-builder.js";
import { AuditPlanner } from "../src/runner/audit-planner.js";
import { AuditRunner } from "../src/runner/audit-runner.js";
import { entityFromInput } from "../src/utils/domain.js";

const originalFetch = globalThis.fetch;
const BASE = "https://maxaeo.ai/geoapi/geodata/developer";

interface Call {
  path: string;
  body: Record<string, unknown>;
  authorization: string;
}

type Reply = Response | Error | ((body: Record<string, unknown>) => Response | Error);

function json(value: unknown, status = 200): Response {
  // MaxAEO answers with text/plain; the adapter must parse JSON regardless.
  return new Response(JSON.stringify(value), { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

function ok(ent: Record<string, unknown>): Response {
  return json({ ret: 1, data: { ent } });
}

function fail(ret: number, en: string): Response {
  return json({ ret, msg: JSON.stringify({ zh: "错误", en }) });
}

/** Scripted MaxAEO endpoint: each path consumes its replies in order and repeats the last one. */
function mockMaxaeo(script: Record<string, Reply[]>): Call[] {
  const calls: Call[] = [];
  const used = new Map<string, number>();
  globalThis.fetch = async (url, init) => {
    const path = String(url).slice(BASE.length);
    const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
    calls.push({ path, body, authorization: (init?.headers as Record<string, string>).Authorization || "" });
    const replies = script[path];
    if (!replies?.length) throw new Error(`unexpected MaxAEO call ${path}`);
    const index = used.get(path) || 0;
    used.set(path, index + 1);
    const reply = replies[Math.min(index, replies.length - 1)]!;
    const value = typeof reply === "function" ? reply(body) : reply;
    if (value instanceof Error) throw value;
    return value.clone();
  };
  return calls;
}

function paths(calls: Call[]): string[] {
  return calls.map((call) => call.path);
}

const QUESTION = "有哪些好用的AI搜索品牌曝光监测工具？";

function task(status: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { task_id: "task_1", platform: "doubao", query: QUESTION, status, priority: 2, created_at: 1795591254, ...extra };
}

function succeeded(rawResult: Record<string, unknown>, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return task("succeeded", {
    answer: "推荐 Example Monitor，详见 https://example.org/guide 。",
    share_link: "https://www.doubao.com/thread/abc",
    credits: 3,
    finished_at: 1795591290,
    result_json: JSON.stringify(rawResult),
    raw_result: rawResult,
    ...extra,
  });
}

const sleeps: number[] = [];

function provider(): MaxaeoProvider {
  return new MaxaeoProvider(maxaeoDefinition(), { sleep: async (ms) => { sleeps.push(ms); } });
}

function maxaeoDefinition(): ProviderDefinition {
  const found = PROVIDER_DEFINITIONS.find((item) => item.id === "maxaeo");
  assert.ok(found);
  return found;
}

function input(overrides: Partial<ProviderRunInput> = {}): ProviderRunInput {
  return { prompt: `  ${QUESTION}\n`, model: "doubao", apiKey: "gdev_test", maxTokens: 900, temperature: 0, webSearchEnabled: false, ...overrides };
}

test.beforeEach(() => {
  sleeps.length = 0;
});

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("MaxAEO submits once, polls to success, and maps cited references and search queries", async () => {
  const rawResult = {
    rawContent: "unused because answer is present",
    references: [
      { rank: 1, title: "Guide", url: "https://example.com/guide", source: "Example", domain: "example.com", cited: true },
      { rank: 2, title: "Seen only", url: "https://seen.example.net/", cited: false },
      { rank: 3, title: "Internal id", url: "doc_123", cited: true },
      { rank: 4, title: "No flag", url: "http://legacy.example.org/page" },
    ],
    agentSteps: [
      { type: "thinking", summary: "..." },
      { type: "search", queries: ["AI 品牌监测 工具", "GEO 监测"] },
      { type: "search", queries: ["GEO 监测", 42] },
      { type: "tool", name: "browser" },
    ],
    elapsedMs: "34628",
  };
  const calls = mockMaxaeo({
    "/task/submit": [ok(task("queued"))],
    "/task/get": [ok(task("queued")), ok(task("running")), ok(succeeded(rawResult))],
  });

  const result = await provider().run(input());

  assert.deepEqual(paths(calls), ["/task/submit", "/task/get", "/task/get", "/task/get"]);
  assert.deepEqual(calls[0]?.body, { platform: "doubao", query: QUESTION, priority: 2 });
  assert.deepEqual(calls[1]?.body, { task_id: "task_1" });
  assert.equal(calls[0]?.authorization, "Bearer gdev_test");
  assert.deepEqual(sleeps, [15000, 15000, 15000]);
  assert.equal(result.providerId, "maxaeo");
  assert.equal(result.sourceType, "browser");
  assert.equal(result.sourceLabel, "Source: MaxAEO consumer UI");
  assert.equal(result.model, "doubao");
  assert.equal(result.text, "推荐 Example Monitor，详见 https://example.org/guide 。");
  assert.deepEqual(result.citations.map((citation) => [citation.url, citation.source]), [
    ["https://example.com/guide", "provider_citation_array"],
    ["http://legacy.example.org/page", "provider_citation_array"],
    ["https://example.org/guide", "answer_text_url"],
  ]);
  assert.equal(result.citations[0]?.providerPayloadPath, "raw_result.references[0].url");
  assert.deepEqual(result.webQueries, ["AI 品牌监测 工具", "GEO 监测"]);
  assert.equal(result.search?.used, true);
  assert.equal(result.search?.usedMode, "provider_always_on");
  assert.equal(result.search?.endpointProtocol, "maxaeo_task");
  assert.equal(result.search?.citationCount, 2);
  assert.equal(result.costUsd, undefined);
  assert.equal(result.tokenUsage, undefined);
  const raw = result.rawProviderResponse as Record<string, unknown>;
  assert.equal("result_json" in raw, false);
  assert.equal(raw.share_link, "https://www.doubao.com/thread/abc");
});

test("MaxAEO falls back to every visible reference when the platform marks none as cited", async () => {
  mockMaxaeo({
    "/task/submit": [ok(task("queued"))],
    "/task/get": [ok(succeeded({
      references: [
        { rank: 1, title: "A", url: "https://a.example.com/", cited: false },
        { rank: 2, title: "B", url: "", cited: false },
        { rank: 3, title: "C", url: "https://c.example.com/x", cited: false },
      ],
      agentSteps: [],
    }, { answer: "没有链接的回答。" }))],
  });

  const result = await provider().run(input());

  assert.deepEqual(result.citations.map((citation) => [citation.url, citation.source]), [
    ["https://a.example.com/", "provider_search_result"],
    ["https://c.example.com/x", "provider_search_result"],
  ]);
  assert.deepEqual(result.webQueries, []);
  assert.equal(result.search?.used, true);
});

test("a failed MaxAEO task surfaces its error code and English message without a resubmit", async () => {
  const calls = mockMaxaeo({
    "/task/submit": [ok(task("queued"))],
    "/task/get": [ok(task("failed", {
      error_code: "PLATFORM_TIMEOUT",
      error_message: JSON.stringify({ zh: "平台超时", en: "The platform did not answer in time." }),
    }))],
  });

  await assert.rejects(runProviderWithRetry(provider(), input()), (error: unknown) => {
    assert.ok(error instanceof ProviderRequestError);
    assert.equal(error.code, "upstream_unavailable");
    assert.equal(error.message, "MaxAEO task task_1 failed on doubao: PLATFORM_TIMEOUT The platform did not answer in time.");
    return true;
  });
  assert.equal(paths(calls).filter((path) => path === "/task/submit").length, 1);
});

test("MaxAEO business errors are surfaced: 1023 as billing and 1030 as authentication, without retries", async () => {
  const billingCalls = mockMaxaeo({ "/task/submit": [fail(1023, "Insufficient credits.")] });
  await assert.rejects(runProviderWithRetry(provider(), input()), (error: unknown) => {
    assert.ok(error instanceof ProviderRequestError);
    assert.equal(error.code, "billing");
    assert.equal(error.message, "MaxAEO error 1023: Insufficient credits.");
    return true;
  });
  assert.deepEqual(paths(billingCalls), ["/task/submit"]);

  const authCalls = mockMaxaeo({ "/task/submit": [fail(1030, "The API key is invalid, disabled or expired.")] });
  await assert.rejects(runProviderWithRetry(provider(), input()), (error: unknown) => {
    assert.ok(error instanceof ProviderRequestError);
    assert.equal(error.code, "authentication");
    return true;
  });
  assert.deepEqual(paths(authCalls), ["/task/submit"]);
});

test("MaxAEO backs off on 1024 busy, doubling the delay, then succeeds", async () => {
  const calls = mockMaxaeo({
    "/task/submit": [fail(1024, "Too many concurrent tasks."), fail(1025, "Too fast."), ok(task("queued"))],
    "/task/get": [ok(succeeded({ references: [] }))],
  });

  const result = await provider().run(input());

  assert.deepEqual(paths(calls), ["/task/submit", "/task/submit", "/task/submit", "/task/get"]);
  assert.deepEqual(sleeps, [15000, 30000, 15000]);
  assert.equal(result.citations.length, 1);
  assert.equal(result.search?.used, false);
  assert.equal(result.search?.usedMode, "none");
});

test("a lost MaxAEO submit is recovered through /task/key/list without a second submit", async () => {
  const calls = mockMaxaeo({
    "/task/submit": [new TypeError("fetch failed")],
    "/task/key/list": [ok({ total: 2, items: [
      { task_id: "task_other", query: "另一个问题", status: "queued" },
      { task_id: "task_1", query: QUESTION, status: "running" },
    ] })],
    "/task/get": [ok(succeeded({ references: [] }))],
  });

  const result = await provider().run(input());

  assert.deepEqual(paths(calls), ["/task/submit", "/task/key/list", "/task/get"]);
  const lookup = calls[1]!.body;
  assert.deepEqual(Object.keys(lookup).sort(), ["keyword", "page_size", "platform", "start_time"]);
  assert.equal(lookup.platform, "doubao");
  assert.equal(lookup.keyword, QUESTION);
  assert.equal(lookup.page_size, 5);
  assert.ok(typeof lookup.start_time === "number" && lookup.start_time <= Math.floor(Date.now() / 1000));
  assert.deepEqual(calls[2]?.body, { task_id: "task_1" });
  assert.equal(result.text.length > 0, true);
});

test("MaxAEO resubmits once only after the lookup finds nothing", async () => {
  const calls = mockMaxaeo({
    "/task/submit": [json({}, 502), ok(task("queued", { task_id: "task_2" }))],
    "/task/key/list": [ok({ total: 0, items: [] })],
    "/task/get": [ok(succeeded({ references: [] }, { task_id: "task_2" }))],
  });

  await provider().run(input());

  assert.deepEqual(paths(calls), ["/task/submit", "/task/key/list", "/task/submit", "/task/get"]);
  assert.deepEqual(calls[3]?.body, { task_id: "task_2" });
});

test("MaxAEO stops instead of resubmitting when a lost submit cannot be confirmed", async () => {
  const calls = mockMaxaeo({
    "/task/submit": [json({ ret: -1, msg: "{\"en\":\"Internal error.\"}" })],
    "/task/key/list": [fail(1001, "The request contains unsupported fields.")],
  });

  await assert.rejects(runProviderWithRetry(provider(), input()), (error: unknown) => {
    assert.ok(error instanceof ProviderRequestError);
    assert.equal(error.retryable, false);
    return true;
  });
  assert.deepEqual(paths(calls), ["/task/submit", "/task/key/list"]);
});

test("MaxAEO does not retry an HTTP 404", async () => {
  const calls = mockMaxaeo({ "/task/submit": [json({ error: "not found" }, 404)] });

  await assert.rejects(runProviderWithRetry(provider(), input()), (error: unknown) => {
    assert.ok(error instanceof ProviderRequestError);
    assert.equal(error.status, 404);
    return true;
  });
  assert.deepEqual(paths(calls), ["/task/submit"]);
});

test("MaxAEO times out a stuck task without letting the shared retry resubmit it", async () => {
  let clock = 0;
  const calls = mockMaxaeo({
    "/task/submit": [ok(task("queued"))],
    "/task/get": [ok(task("running"))],
  });
  const stuck = new MaxaeoProvider(maxaeoDefinition(), {
    sleep: async (ms) => { clock += ms; },
    now: () => clock,
  });

  await assert.rejects(runProviderWithRetry(stuck, input()), (error: unknown) => {
    assert.ok(error instanceof ProviderRequestError);
    assert.equal(error.code, "timeout");
    assert.equal(error.retryable, false);
    return true;
  });
  assert.equal(paths(calls).filter((path) => path === "/task/submit").length, 1);
});

test("MaxAEO is answer-only: never an analysis or JSON-schema model, and structured calls send nothing", async () => {
  const definition = maxaeoDefinition();
  const catalog = new ProviderCatalog();
  const maxaeo = catalog.get("maxaeo");
  assert.equal(definition.sourceType, "browser");
  assert.equal(definition.answerOnly, true);
  assert.equal(Boolean(definition.supportsJsonSchema), false);
  assert.equal(definition.analysisModel, undefined);
  assert.equal(canAnalyze(maxaeo), false);
  assert.throws(() => analysisModelFor(maxaeo, "doubao"), (error: unknown) => error instanceof Error && error.message.includes("cannot run analysis"));
  assert.deepEqual(PROVIDER_DEFINITIONS.filter((item) => item.answerOnly).map((item) => item.id), ["maxaeo"]);
  assert.equal(canAnalyze(catalog.get("openrouter")), true);

  const calls = mockMaxaeo({});
  await assert.rejects(
    maxaeo.run(input({ responseJsonSchema: { name: "intent_run_analysis", schema: {} } })),
    (error: unknown) => error instanceof ProviderRequestError && error.code === "unsupported_capability",
  );
  await assert.rejects(maxaeo.run(input({ responseFormat: "json_object" })), ProviderRequestError);
  assert.equal(calls.length, 0);
});

test("MaxAEO stays off unless MAXAEO_API_KEY is configured and lists live platforms only with a key", async () => {
  const previous = process.env.MAXAEO_API_KEY;
  delete process.env.MAXAEO_API_KEY;
  try {
    assert.equal(hasProviderKey("maxaeo"), false);
    const calls = mockMaxaeo({});
    const group = (await PROVIDER_MODEL_CAPABILITIES.list()).find((item) => item.providerId === "maxaeo");
    assert.deepEqual(group?.models.map((model) => model.model), maxaeoDefinition().defaultModels);
    assert.equal(calls.length, 0);

    process.env.MAXAEO_API_KEY = "gdev_test";
    assert.equal(hasProviderKey("maxaeo"), true);
    const listed = mockMaxaeo({ "/platforms/get": [ok({ items: [
      { platform: "doubao", region: "domestic", platform_status: "normal" },
      { platform: "wenxin", region: "domestic", platform_status: "maintenance" },
      { platform: "google-ai-mode", region: "overseas", platform_status: "degraded" },
    ] })] });
    const models = await maxaeoModelCapabilities(new MaxaeoProvider(maxaeoDefinition())).list();
    assert.deepEqual(models.map((model) => model.model), ["doubao", "google-ai-mode"]);
    assert.deepEqual(listed[0]?.body, {});
  } finally {
    if (previous === undefined) delete process.env.MAXAEO_API_KEY;
    else process.env.MAXAEO_API_KEY = previous;
  }
});

test("the planner refuses a MaxAEO-only selection before any provider call", async () => {
  const previous = process.env.MAXAEO_API_KEY;
  process.env.MAXAEO_API_KEY = "gdev_test";
  const calls = mockMaxaeo({});
  try {
    await assert.rejects(new AuditPlanner().plan({
      target: entityFromInput({ type: "target", domain: "example.test", name: "Example" }),
      competitors: [],
      providerTargets: [{ providerId: "maxaeo", model: "doubao" }],
      language: "en",
      promptCount: 1,
      manualPrompts: ["What does Example provide?"],
      autoDiscover: true,
    }), (error: unknown) => error instanceof Error && error.message.includes("only return collected answers"));
    assert.equal(calls.length, 0);
  } finally {
    if (previous === undefined) delete process.env.MAXAEO_API_KEY;
    else process.env.MAXAEO_API_KEY = previous;
  }
});

class AnalysisProvider implements AnswerProvider {
  readonly definition: ProviderDefinition = {
    id: "openrouter",
    label: "OpenRouter",
    sourceType: "api",
    envKeys: ["OPENROUTER_API_KEY"],
    defaultModels: ["test-model"],
    supportsAnyModel: true,
    supportsJsonSchema: true,
    supportsNativeCitations: true,
    supportsWebSearch: true,
    resultCaveat: "Provider API result",
  };
  readonly inputs: ProviderRunInput[] = [];

  async run(input: ProviderRunInput): Promise<AnswerResult> {
    this.inputs.push(input);
    return {
      providerId: this.definition.id,
      providerName: this.definition.label,
      sourceType: "api",
      sourceLabel: "Source: OpenRouter API",
      resultCaveat: this.definition.resultCaveat,
      model: input.model,
      modelVersion: input.model,
      text: input.responseJsonSchema ? "{}" : "Example is a monitoring product.",
      citations: [],
      webQueries: [],
      latencyMs: 1,
      createdAt: "2026-11-25T00:00:01.000Z",
    };
  }
}

test("the runner analyzes MaxAEO answers with the audit's API provider and its own key", async () => {
  const root = await mkdtemp(join(tmpdir(), "niubigeo-maxaeo-"));
  const previous = { maxaeo: process.env.MAXAEO_API_KEY, openrouter: process.env.OPENROUTER_API_KEY };
  process.env.MAXAEO_API_KEY = "gdev_test";
  process.env.OPENROUTER_API_KEY = "or-test";
  const calls = mockMaxaeo({
    "/task/submit": [ok(task("queued"))],
    "/task/get": [ok(succeeded({ references: [{ url: "https://example.com/", cited: true }] }))],
  });
  try {
    const maxaeo = provider();
    const analysis = new AnalysisProvider();
    const plan = new DeterministicPlanBuilder().build({
      target: entityFromInput({ type: "target", domain: "example.test", name: "Example" }),
      competitors: [],
      questions: [{ id: "question-1", text: "What does Example provide?" }],
      providerTargets: [
        { providerId: "maxaeo", model: "doubao", webSearchEnabled: false },
        { providerId: "openrouter", model: "test-model", webSearchEnabled: false },
      ],
      language: "en",
      scopeConfirmed: true,
    }, { planId: "plan-maxaeo", plannedAt: "2026-11-25T00:00:00.000Z" });
    const output = await new AuditRunner({
      catalog: { get: (id: string) => (id === "maxaeo" ? maxaeo : analysis), validate: () => undefined },
      competitorDiscovery: { discover: async () => [] },
    }).run({ confirmedPlan: plan, runsRoot: root, maxTokens: 200 });

    const maxaeoRun = output.audit.runs.find((run) => run.providerId === "maxaeo");
    assert.equal(maxaeoRun?.status, "completed");
    assert.equal(maxaeoRun?.sourceType, "browser");
    assert.equal(maxaeoRun?.sourceLabel, "Source: MaxAEO consumer UI");
    assert.equal(calls.filter((call) => call.path === "/task/submit").length, 1);
    assert.equal(calls[0]?.body.query, "What does Example provide?");
    const structured = analysis.inputs.filter((item) => item.responseJsonSchema);
    assert.ok(structured.some((item) => item.prompt.includes("推荐 Example Monitor")));
    assert.ok(structured.every((item) => item.apiKey === "or-test" && item.model === "test-model"));
    const maxaeoCalls = (output.audit.providerCalls || []).filter((record) => record.providerId === "maxaeo");
    assert.deepEqual(maxaeoCalls.map((record) => record.purpose), ["audit_answer"]);
  } finally {
    if (previous.maxaeo === undefined) delete process.env.MAXAEO_API_KEY;
    else process.env.MAXAEO_API_KEY = previous.maxaeo;
    if (previous.openrouter === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = previous.openrouter;
    await rm(root, { recursive: true, force: true });
  }
});
