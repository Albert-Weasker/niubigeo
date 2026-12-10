import type { AnswerProvider, AnswerResult, Citation, ProviderDefinition, ProviderRunInput, SearchExecution } from "../core/types.js";
import { hasProviderKey, resolveProviderKey } from "../config/env.js";
import { citationFromUrl, dedupeCitations, extractTextUrlCitations } from "./citation-extractors.js";
import { postJsonWithRetry } from "./http.js";
import type { ProviderModelCapability, ProviderModelCapabilitySource } from "./model-capability-catalog.js";
import { failureCodeForStatus, ProviderRequestError, type ProviderFailureCode } from "./provider-error.js";
import { providerSourceLabel } from "./provider-role.js";
import { uniqueStrings } from "./search-execution.js";

export const MAXAEO_API_BASE_URL = "https://maxaeo.ai/geoapi/geodata/developer";

const TERMINAL_STATUSES = new Set(["succeeded", "failed", "canceled"]);
const BUSY_RETS = new Set([1024, 1025]);

export interface MaxaeoProviderOptions {
  baseUrl?: string | undefined;
  pollIntervalMs?: number | undefined;
  busyBackoffMs?: number | undefined;
  busyRetries?: number | undefined;
  lookupDelayMs?: number | undefined;
  runningTimeoutMs?: number | undefined;
  totalTimeoutMs?: number | undefined;
  sleep?: ((ms: number) => Promise<void>) | undefined;
  now?: (() => number) | undefined;
}

type MaxaeoReply =
  | { kind: "ok"; ent: Record<string, unknown> }
  | { kind: "error"; ret: number; message: string }
  | { kind: "unknown"; message: string };

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** MaxAEO messages are JSON strings shaped as {"zh": "...", "en": "..."}. */
function englishMessage(value: unknown): string {
  const raw = text(value);
  try {
    const parsed = asObject(JSON.parse(raw));
    return text(parsed?.en) || text(parsed?.zh) || raw;
  } catch {
    return raw;
  }
}

function retFailureCode(ret: number): ProviderFailureCode {
  if (ret === 1030) return "authentication";
  if (ret === 1023) return "billing";
  if (BUSY_RETS.has(ret)) return "rate_limited";
  if (ret === 1029) return "upstream_unavailable";
  if (ret === 1001) return "invalid_response";
  return "unknown";
}

function retError(reply: { ret: number; message: string }, retryable?: boolean): ProviderRequestError {
  return new ProviderRequestError({
    code: retFailureCode(reply.ret),
    message: `MaxAEO error ${reply.ret}: ${reply.message}`,
    // Maintenance lasts longer than the shared retry window.
    retryable: retryable ?? (reply.ret === 1029 ? false : undefined),
  });
}

function httpUrl(value: unknown): string | undefined {
  const url = text(value).trim();
  return url.startsWith("https://") || url.startsWith("http://") ? url : undefined;
}

function referenceCitations(rawResult: Record<string, unknown> | null): Citation[] {
  const references = Array.isArray(rawResult?.references) ? rawResult.references : [];
  const cited = references.filter((reference) => asObject(reference)?.cited !== false);
  // Some platforms mark every visible source as cited:false; the list is still the UI's own source panel.
  const source = cited.length ? "provider_citation_array" : "provider_search_result";
  const chosen = new Set(cited.length ? cited : references);
  const citations: Citation[] = [];
  references.forEach((reference, index) => {
    if (!chosen.has(reference)) return;
    const row = asObject(reference);
    const url = httpUrl(row?.url);
    if (!url) return;
    const citation = citationFromUrl(url, text(row?.title) || undefined, citations.length, source, `raw_result.references[${index}].url`);
    if (citation) citations.push(citation);
  });
  return dedupeCitations(citations);
}

function searchQueries(rawResult: Record<string, unknown> | null): string[] {
  const steps = Array.isArray(rawResult?.agentSteps) ? rawResult.agentSteps : [];
  return uniqueStrings(steps.flatMap((step) => {
    const row = asObject(step);
    if (row?.type !== "search" || !Array.isArray(row.queries)) return [];
    return row.queries.filter((query): query is string => typeof query === "string");
  }));
}

export class MaxaeoProvider implements AnswerProvider {
  private readonly baseUrl: string;
  private readonly pollIntervalMs: number;
  private readonly busyBackoffMs: number;
  private readonly busyRetries: number;
  private readonly lookupDelayMs: number;
  private readonly runningTimeoutMs: number;
  private readonly totalTimeoutMs: number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;
  /** Task ids already owned by a run, so a lost-submit lookup never adopts a sibling sample's task. */
  private readonly claimedTaskIds = new Set<string>();

  constructor(readonly definition: ProviderDefinition, options: MaxaeoProviderOptions = {}) {
    this.baseUrl = options.baseUrl || MAXAEO_API_BASE_URL;
    this.pollIntervalMs = options.pollIntervalMs ?? 15000;
    this.busyBackoffMs = options.busyBackoffMs ?? 15000;
    this.busyRetries = options.busyRetries ?? 4;
    this.lookupDelayMs = options.lookupDelayMs ?? 5000;
    this.runningTimeoutMs = options.runningTimeoutMs ?? 10 * 60 * 1000;
    this.totalTimeoutMs = options.totalTimeoutMs ?? 60 * 60 * 1000;
    this.sleep = options.sleep || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.now = options.now || Date.now;
  }

  async run(input: ProviderRunInput): Promise<AnswerResult> {
    if (input.responseJsonSchema || input.responseFormat || input.structuredOutputTool) {
      throw new ProviderRequestError({
        code: "unsupported_capability",
        message: "MaxAEO returns consumer UI answers only and cannot produce structured output.",
        retryable: false,
      });
    }
    const query = input.prompt.trim();
    const started = this.now();
    const taskId = await this.submit(input.apiKey, input.model, query);
    const task = await this.waitForTask(input.apiKey, taskId, started);
    const status = text(task.status);
    if (status !== "succeeded") {
      const reason = [text(task.error_code), englishMessage(task.error_message)].filter(Boolean).join(" ");
      throw new ProviderRequestError({
        code: "upstream_unavailable",
        message: `MaxAEO task ${taskId} ${status} on ${input.model}${reason ? `: ${reason}` : "."}`,
        retryable: false,
      });
    }

    const rawResult = asObject(task.raw_result);
    const answer = (text(task.answer) || text(rawResult?.rawContent)).trim();
    if (!answer) {
      // The task is already billed; a retry would charge again for the same question.
      throw new ProviderRequestError({ code: "empty_answer", message: `MaxAEO task ${taskId} returned no answer text.`, retryable: false });
    }
    const nativeCitations = referenceCitations(rawResult);
    const citations = dedupeCitations([...nativeCitations, ...extractTextUrlCitations(answer, nativeCitations.length)]);
    const webQueries = searchQueries(rawResult);
    const { result_json: _resultJson, ...rawTask } = task;
    return {
      providerId: this.definition.id,
      providerName: this.definition.label,
      sourceType: this.definition.sourceType,
      sourceLabel: providerSourceLabel(this.definition),
      resultCaveat: this.definition.resultCaveat,
      model: input.model,
      modelVersion: text(task.platform) || input.model,
      text: answer,
      rawProviderResponse: rawTask,
      citations,
      webQueries,
      search: this.searchExecution(input, webQueries, nativeCitations.length),
      latencyMs: this.now() - started,
      createdAt: new Date().toISOString(),
    };
  }

  /** Catalog reads use the repo's catalog convention: one attempt, 10 s timeout, no shared retries. */
  async listPlatforms(apiKey: string): Promise<ProviderModelCapability[]> {
    let reply: MaxaeoReply;
    try {
      const response = await fetch(`${this.baseUrl}/platforms/get`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(10000),
      });
      reply = readReply("/platforms/get", { ok: response.ok, status: response.status, data: await response.json().catch(() => ({})) });
    } catch (error) {
      if (error instanceof ProviderRequestError) throw error;
      reply = { kind: "unknown", message: error instanceof Error ? error.message : String(error) };
    }
    if (reply.kind === "error") throw retError(reply);
    if (reply.kind === "unknown") throw new ProviderRequestError({ code: "upstream_unavailable", message: `MaxAEO platform list is unavailable: ${reply.message}` });
    const items = Array.isArray(reply.ent.items) ? reply.ent.items : [];
    return items.flatMap((item) => {
      const row = asObject(item);
      const platform = text(row?.platform);
      if (!platform || row?.platform_status === "maintenance") return [];
      return [{
        providerId: this.definition.id,
        model: platform,
        name: platform,
        vendor: text(row?.region) || undefined,
        nativeWebSearchSupported: false,
        source: "provider_catalog" as const,
      }];
    });
  }

  private searchExecution(input: ProviderRunInput, webQueries: string[], citationCount: number): SearchExecution {
    // NiubiGEO sends no search option; the consumer UI decides, and the captured queries/sources are the evidence.
    const used = webQueries.length > 0 || citationCount > 0;
    return {
      requested: Boolean(input.webSearchEnabled),
      requestMode: input.webSearchMode || "auto",
      used,
      usedMode: used ? "provider_always_on" : input.webSearchEnabled ? "requested_not_confirmed" : "none",
      endpointKind: "official_api",
      endpointProtocol: "maxaeo_task",
      endpointUrl: `${this.baseUrl}/task/submit`,
      webQueries,
      citationCount,
      executionMode: used ? "provider_always_on" : "unverified",
      note: "Search is decided by the consumer AI UI. Queries and sources are those MaxAEO captured from the page.",
    };
  }

  /** Submit is billed and not idempotent: confirm a lost submit before trying again. */
  private async submit(apiKey: string, platform: string, query: string): Promise<string> {
    const startTime = Math.floor(this.now() / 1000) - 5;
    let busyDelay = this.busyBackoffMs;
    let busyAttempts = 0;
    let resubmitted = false;
    while (true) {
      const reply = await this.call("/task/submit", apiKey, { platform, query, priority: 2 }, 1);
      if (reply.kind === "ok") {
        const taskId = text(reply.ent.task_id);
        if (!taskId) throw new ProviderRequestError({ code: "invalid_response", message: "MaxAEO accepted the task but returned no task_id.", retryable: false });
        this.claimedTaskIds.add(taskId);
        return taskId;
      }
      if (reply.kind === "error") {
        if (BUSY_RETS.has(reply.ret) && busyAttempts < this.busyRetries) {
          busyAttempts += 1;
          await this.sleep(busyDelay);
          busyDelay *= 2;
          continue;
        }
        throw retError(reply);
      }
      await this.sleep(this.lookupDelayMs);
      const found = await this.findSubmittedTask(apiKey, platform, query, startTime);
      if (found) {
        this.claimedTaskIds.add(found);
        return found;
      }
      if (resubmitted) {
        throw new ProviderRequestError({
          code: "upstream_unavailable",
          message: `MaxAEO submit outcome is unknown after one resubmit: ${reply.message}`,
          retryable: false,
        });
      }
      resubmitted = true;
    }
  }

  private async findSubmittedTask(apiKey: string, platform: string, query: string, startTime: number): Promise<string | undefined> {
    const reply = await this.call("/task/key/list", apiKey, { platform, keyword: query.slice(0, 256), start_time: startTime, page_size: 5 });
    if (reply.kind !== "ok") {
      throw new ProviderRequestError({
        code: "upstream_unavailable",
        message: "MaxAEO could not confirm whether the task was created; it was not resubmitted to avoid a duplicate charge.",
        retryable: false,
      });
    }
    const items = Array.isArray(reply.ent.items) ? reply.ent.items : [];
    for (const item of items) {
      const row = asObject(item);
      const taskId = text(row?.task_id);
      if (taskId && text(row?.query) === query && !this.claimedTaskIds.has(taskId)) return taskId;
    }
    return undefined;
  }

  private async waitForTask(apiKey: string, taskId: string, started: number): Promise<Record<string, unknown>> {
    let leftQueueAt: number | undefined;
    while (true) {
      await this.sleep(this.pollIntervalMs);
      const reply = await this.call("/task/get", apiKey, { task_id: taskId }).catch((error: unknown) => {
        // The task exists and may be billed; never let the shared retry resubmit it.
        if (error instanceof ProviderRequestError) throw new ProviderRequestError({ code: error.code, message: error.message, status: error.status, retryable: false });
        throw error;
      });
      if (reply.kind === "error" && !BUSY_RETS.has(reply.ret)) throw retError(reply, false);
      if (reply.kind === "ok") {
        const status = text(reply.ent.status);
        if (TERMINAL_STATUSES.has(status)) return reply.ent;
        if (status !== "queued" && leftQueueAt === undefined) leftQueueAt = this.now();
      }
      const now = this.now();
      if ((leftQueueAt !== undefined && now - leftQueueAt > this.runningTimeoutMs) || now - started > this.totalTimeoutMs) {
        throw new ProviderRequestError({
          code: "timeout",
          message: `MaxAEO task ${taskId} did not finish in time; it may still complete in the MaxAEO console.`,
          retryable: false,
        });
      }
    }
  }

  private async call(path: string, apiKey: string, body: Record<string, unknown>, attempts?: number): Promise<MaxaeoReply> {
    let response;
    try {
      response = await postJsonWithRetry(`${this.baseUrl}${path}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }, attempts);
    } catch (error) {
      return { kind: "unknown", message: error instanceof Error ? error.message : String(error) };
    }
    return readReply(path, response);
  }
}

/** HTTP 200 carries business errors in `ret`; 5xx, timeouts and ret -1 leave the outcome unknown. */
function readReply(path: string, response: { ok: boolean; status: number; data: unknown }): MaxaeoReply {
  if (!response.ok) {
    if (response.status >= 500 || response.status === 408) return { kind: "unknown", message: `HTTP ${response.status}` };
    throw new ProviderRequestError({
      code: failureCodeForStatus(response.status),
      message: `MaxAEO ${path} failed with HTTP ${response.status}`,
      status: response.status,
    });
  }
  const root = asObject(response.data);
  if (typeof root?.ret !== "number" || root.ret === -1) return { kind: "unknown", message: englishMessage(root?.msg) || "unreadable response" };
  if (root.ret !== 1) return { kind: "error", ret: root.ret, message: englishMessage(root.msg) };
  const ent = asObject(asObject(root.data)?.ent);
  return ent ? { kind: "ok", ent } : { kind: "unknown", message: "response has no data.ent" };
}

/** Lists live platforms only when a MaxAEO key is configured; otherwise no request leaves the machine. */
export function maxaeoModelCapabilities(provider: MaxaeoProvider): ProviderModelCapabilitySource {
  let cached: { loadedAt: number; models: Promise<ProviderModelCapability[]> } | undefined;
  return {
    providerId: provider.definition.id,
    list: async () => {
      if (!hasProviderKey(provider.definition.id)) {
        return provider.definition.defaultModels.map((model) => ({
          providerId: provider.definition.id,
          model,
          name: model,
          nativeWebSearchSupported: false,
          source: "provider_definition" as const,
        }));
      }
      if (!cached || Date.now() - cached.loadedAt > 15 * 60 * 1000) {
        const models = provider.listPlatforms(resolveProviderKey(provider.definition.id));
        cached = { loadedAt: Date.now(), models };
        models.catch(() => { cached = undefined; });
      }
      return cached.models;
    },
  };
}
