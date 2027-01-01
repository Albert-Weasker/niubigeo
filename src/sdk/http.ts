import { NiubiGEOError, type RateLimitInfo } from "./types.js";

export interface HttpRequestOptions {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  query?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
  idempotencyKey?: string;
  signal?: AbortSignal;
  accept?: string;
  timeoutMs?: number;
}

export interface HttpClientConfig {
  apiKey?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  defaultTimeoutMs?: number;
}

export const DEFAULT_API_BASE_URL = "https://api.niubigeo.ai";

export function normalizeBaseUrl(raw?: string): string {
  const cleaned = (raw || DEFAULT_API_BASE_URL).trim().replace(/\/+$/, "");
  if (cleaned.endsWith("/v1")) {
    return cleaned.slice(0, -3);
  }
  return cleaned || DEFAULT_API_BASE_URL;
}

export function generateIdempotencyKey(): string {
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.randomUUID === "function") {
    return `ng_${globalThis.crypto.randomUUID()}`;
  }
  return `ng_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function parseRateLimitHeaders(headers: Headers): RateLimitInfo {
  const limitRaw = headers.get("X-RateLimit-Limit");
  const remRaw = headers.get("X-RateLimit-Remaining");
  const reset = headers.get("X-RateLimit-Reset") ?? undefined;
  const retryRaw = headers.get("Retry-After");
  const requestId = headers.get("X-Request-Id") ?? undefined;
  return {
    ...(limitRaw && !Number.isNaN(Number(limitRaw)) ? { limit: Number(limitRaw) } : {}),
    ...(remRaw && !Number.isNaN(Number(remRaw)) ? { remaining: Number(remRaw) } : {}),
    ...(reset ? { reset } : {}),
    ...(retryRaw && !Number.isNaN(Number(retryRaw)) ? { retryAfter: Number(retryRaw) } : {}),
    ...(requestId ? { requestId } : {}),
  };
}

export function buildUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, string | number | boolean | null | undefined>
): string {
  const root = normalizeBaseUrl(baseUrl);
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${root}${cleanPath}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === "") continue;
      url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

/**
 * Low-level HTTP transport using strictly CORS-whitelisted headers for api.niubigeo.ai:
 * Authorization, Content-Type, Accept, Accept-Language, Idempotency-Key, X-Request-Id.
 */
export class HttpTransport {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultTimeoutMs: number;
  lastRateLimit?: RateLimitInfo;

  constructor(config: HttpClientConfig) {
    this.apiKey = (config.apiKey ?? "").trim();
    this.baseUrl = normalizeBaseUrl(config.baseUrl);
    this.fetchImpl = config.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.defaultTimeoutMs = config.defaultTimeoutMs ?? 180_000;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  hasApiKey(): boolean {
    return this.apiKey.length > 0;
  }

  private createHeaders(opts: HttpRequestOptions): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: opts.accept ?? "application/json",
    };
    if (this.apiKey) {
      headers["Authorization"] = `Bearer ${this.apiKey}`;
    }
    if (opts.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (opts.method === "POST") {
      headers["Idempotency-Key"] = opts.idempotencyKey || generateIdempotencyKey();
    }
    return headers;
  }

  async rawFetch(opts: HttpRequestOptions): Promise<Response> {
    const url = buildUrl(this.baseUrl, opts.path, opts.query);
    const headers = this.createHeaders(opts);
    const timeoutMs = opts.timeoutMs ?? this.defaultTimeoutMs;
    const maxAttempts = opts.accept === "text/event-stream" ? 1 : 2;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      // Combine caller signal and timeout controller so passing a signal never
      // disables request timeouts, while preserving mid-stream cancellation
      // after response headers arrive (e.g. SSE streams).
      const controller = timeoutMs > 0 ? new AbortController() : undefined;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
      const useAbortAny =
        Boolean(controller && opts.signal) &&
        typeof AbortSignal !== "undefined" &&
        typeof AbortSignal.any === "function";
      const onCallerAbort = () => controller?.abort(opts.signal?.reason);
      let listenerAttached = false;
      if (controller && opts.signal && !useAbortAny) {
        if (opts.signal.aborted) {
          onCallerAbort();
        } else {
          opts.signal.addEventListener("abort", onCallerAbort, { once: true });
          listenerAttached = true;
        }
      }
      const effectiveSignal =
        controller && opts.signal
          ? useAbortAny
            ? AbortSignal.any([opts.signal, controller.signal])
            : controller.signal
          : controller?.signal ?? opts.signal;

      let returnedStream = false;
      try {
        const response = await this.fetchImpl(url, {
          method: opts.method,
          headers,
          body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
          signal: effectiveSignal,
        });

        this.lastRateLimit = parseRateLimitHeaders(response.headers);

        if (!response.ok) {
          await this.throwApiError(response, this.lastRateLimit);
        }
        returnedStream = opts.accept === "text/event-stream";
        return response;
      } catch (err) {
        if (err instanceof NiubiGEOError) {
          throw err;
        }
        if ((err instanceof Error && err.name === "AbortError") || controller?.signal.aborted || opts.signal?.aborted) {
          throw new NiubiGEOError("Request timed out or canceled.", {
            status: 408,
            code: "request_aborted",
            retryable: true,
          });
        }
        if (attempt < maxAttempts && !opts.signal?.aborted) {
          await new Promise((r) => setTimeout(r, 400));
          continue;
        }
        const msg = err instanceof Error ? err.message : String(err);
        throw new NiubiGEOError(`Network request failed: ${msg}`, {
          status: 0,
          code: "network_error",
          retryable: true,
        });
      } finally {
        if (timer) clearTimeout(timer);
        if (listenerAttached && !returnedStream) {
          opts.signal?.removeEventListener("abort", onCallerAbort);
        }
      }
    }
    throw new NiubiGEOError("Network request failed.", { status: 0, code: "network_error", retryable: true });
  }

  async requestJson<T>(opts: HttpRequestOptions): Promise<T> {
    const res = await this.rawFetch(opts);
    if (res.status === 204) {
      return {} as T;
    }
    const text = await res.text();
    if (!text) {
      return {} as T;
    }
    return JSON.parse(text) as T;
  }

  async requestText(opts: HttpRequestOptions): Promise<{ text: string; filename?: string; contentType: string }> {
    const res = await this.rawFetch(opts);
    const text = await res.text();
    const disp = res.headers.get("Content-Disposition") ?? "";
    const match = disp.match(/filename="?([^"]+)"?/i);
    return {
      text,
      filename: match?.[1],
      contentType: res.headers.get("Content-Type") ?? "text/plain; charset=utf-8",
    };
  }

  async requestBytes(opts: HttpRequestOptions): Promise<{ bytes: Uint8Array; filename?: string; contentType: string }> {
    const res = await this.rawFetch(opts);
    const buf = new Uint8Array(await res.arrayBuffer());
    const disp = res.headers.get("Content-Disposition") ?? "";
    const match = disp.match(/filename="?([^"]+)"?/i);
    return {
      bytes: buf,
      filename: match?.[1],
      contentType: res.headers.get("Content-Type") ?? "application/octet-stream",
    };
  }

  private async throwApiError(response: Response, rateLimit: RateLimitInfo): Promise<never> {
    let code = `http_${response.status}`;
    let message = response.statusText || `HTTP ${response.status}`;
    let retryable = response.status >= 500 || response.status === 429;
    let requestId = rateLimit.requestId;

    try {
      const text = await response.text();
      if (text) {
        const parsed = JSON.parse(text) as Record<string, unknown>;
        const nested = parsed.error as Record<string, unknown> | undefined;
        if (nested && typeof nested === "object") {
          code = String(nested.code ?? code);
          message = String(nested.message ?? message);
          retryable = typeof nested.retryable === "boolean" ? nested.retryable : retryable;
          requestId = nested.request_id ? String(nested.request_id) : requestId;
        } else {
          code = String(parsed.code ?? code);
          message = String(parsed.message ?? parsed.detail ?? message);
        }
      }
    } catch {
      // fallback to statusText
    }

    throw new NiubiGEOError(message, {
      status: response.status,
      code,
      retryable,
      requestId,
      rateLimit,
    });
  }
}
