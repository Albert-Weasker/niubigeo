const SENSITIVE_KEY_EXACT = new Set([
  "api_key",
  "apikey",
  "authorization",
  "bearer",
  "secret",
  "signing_secret",
  "webhook_secret",
  "token",
  "access_token",
  "refresh_token",
  "internal_raw_cost_usd",
  "cost_usd",
  "raw_cost_usd",
  "billable_cost_usd",
  "failed_cost_usd",
  "wasted_failed_cost_usd",
  "expected_cost_usd",
  "unit_cost_usd",
  "base_cost_usd",
  "margin",
  "cost_markup",
  "credits_per_usd",
  "system_prompt",
  "planner_prompt",
  "chain_of_thought",
  "internal_thought",
  "reasoning_trace",
  "raw_reasoning",
  "raw_provider_response",
  "rawproviderresponse",
  "idempotency_key",
  "idempotencykey",
  "costusd",
]);

const KEY_TOKEN_PATTERN = /\bngk_(?:live|test)_[A-Za-z0-9_-]{8,}\b/g;
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._-]{12,}/gi;

export function maskSecretString(input: string): string {
  return input
    .replace(KEY_TOKEN_PATTERN, "ngk_****_REDACTED")
    .replace(BEARER_PATTERN, "Bearer [REDACTED]");
}

function isSensitiveKey(key: string): boolean {
  const lower = key.trim().toLowerCase();
  return (
    SENSITIVE_KEY_EXACT.has(lower) ||
    lower.endsWith("_usd") ||
    lower.endsWith("_secret") ||
    lower.startsWith("_internal") ||
    lower.startsWith("internal_")
  );
}

/**
 * Recursively strips internal billing/cost/prompt/secret fields and redacts any embedded ngk_ keys.
 * Safe for public export (HTML, Markdown, JSON, CSV).
 */
export function sanitizePublicPayload<T>(value: T): T {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === "string") {
    return maskSecretString(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePublicPayload(item)) as T;
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(k)) {
        continue;
      }
      out[k] = sanitizePublicPayload(v);
    }
    return out as T;
  }
  return value;
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 14) return `${trimmed.slice(0, 4)}••••`;
  return `${trimmed.slice(0, 9)}••••${trimmed.slice(-4)}`;
}
