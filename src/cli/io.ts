import { createInterface } from "node:readline/promises";
import { sanitizePublicPayload } from "../sdk/index.js";

const useColor = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;

export const ansi = {
  bold: (s: string) => (useColor ? `\x1b[1m${s}\x1b[0m` : s),
  dim: (s: string) => (useColor ? `\x1b[2m${s}\x1b[0m` : s),
  green: (s: string) => (useColor ? `\x1b[32m${s}\x1b[0m` : s),
  yellow: (s: string) => (useColor ? `\x1b[33m${s}\x1b[0m` : s),
  red: (s: string) => (useColor ? `\x1b[31m${s}\x1b[0m` : s),
  cyan: (s: string) => (useColor ? `\x1b[36m${s}\x1b[0m` : s),
};

export function printJson(data: unknown): void {
  process.stdout.write(JSON.stringify(sanitizePublicPayload(data), null, 2) + "\n");
}

export function renderTable(headers: string[], rows: string[][]): string {
  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => stripAnsi(r[i] ?? "").length))
  );
  const pad = (s: string, w: number) => {
    const visible = stripAnsi(s).length;
    return s + " ".repeat(Math.max(0, w - visible));
  };
  const sep = widths.map((w) => "─".repeat(w)).join("  ");
  const lines = [
    headers.map((h, i) => ansi.bold(pad(h, widths[i]!))).join("  "),
    ansi.dim(sep),
    ...rows.map((r) => r.map((cell, i) => pad(cell ?? "", widths[i]!)).join("  ")),
  ];
  return lines.join("\n");
}

export function stripAnsi(str: string): string {
  // eslint-disable-next-line no-control-regex
  return str.replace(/\x1b\[[0-9;]*m/g, "");
}

export async function readStdinJson<T = Record<string, unknown>>(): Promise<T | null> {
  if (process.stdin.isTTY) return null;
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8").trim();
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error("Invalid JSON received from stdin.");
  }
}

export async function promptLine(promptText: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  try {
    const answer = await rl.question(promptText);
    return answer.trim();
  } finally {
    rl.close();
  }
}

export interface ParsedArgs {
  positionals: string[];
  flags: Record<string, string | boolean | string[]>;
}

/**
 * Lightweight zero-dependency CLI flag parser supporting --flag value, --flag=value,
 * repeated flags, boolean flags, and short aliases (-k, -p, -o, -h, -v).
 */
export function parseArgs(argv: string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags: Record<string, string | boolean | string[]> = {};
  const aliases: Record<string, string> = {
    k: "key",
    p: "port",
    o: "out",
    h: "help",
    v: "version",
  };
  const booleanFlags = new Set([
    "json",
    "md",
    "help",
    "version",
    "open",
    "no-open",
    "estimate",
    "stream",
    "atomic",
    "force-refresh",
    "csv",
    "fast",
    "fast-dispatch",
  ]);

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]!;
    if (token === "--") {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith("--")) {
      const body = token.slice(2);
      const eq = body.indexOf("=");
      if (eq !== -1) {
        const key = body.slice(0, eq);
        const val = body.slice(eq + 1);
        setFlag(flags, key, val);
      } else if (booleanFlags.has(body)) {
        flags[body] = true;
      } else {
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith("-")) {
          setFlag(flags, body, next);
          i += 1;
        } else {
          flags[body] = true;
        }
      }
      continue;
    }
    if (token.startsWith("-") && token.length === 2) {
      const short = token.slice(1);
      const mapped = aliases[short] ?? short;
      if (booleanFlags.has(mapped)) {
        flags[mapped] = true;
      } else {
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith("-")) {
          setFlag(flags, mapped, next);
          i += 1;
        } else {
          flags[mapped] = true;
        }
      }
      continue;
    }
    positionals.push(token);
  }

  return { positionals, flags };
}

function setFlag(flags: Record<string, string | boolean | string[]>, key: string, val: string): void {
  const prev = flags[key];
  if (prev === undefined || typeof prev === "boolean") {
    flags[key] = val;
  } else if (Array.isArray(prev)) {
    prev.push(val);
  } else {
    flags[key] = [prev, val];
  }
}

export function flagStr(flags: ParsedArgs["flags"], ...names: string[]): string | undefined {
  for (const name of names) {
    const v = flags[name];
    if (typeof v === "string") return v;
    if (Array.isArray(v) && v.length > 0) return v[v.length - 1];
  }
  return undefined;
}

export function flagBool(flags: ParsedArgs["flags"], ...names: string[]): boolean {
  for (const name of names) {
    const v = flags[name];
    if (v === true || v === "true" || v === "1") return true;
  }
  return false;
}

export function flagList(flags: ParsedArgs["flags"], ...names: string[]): string[] {
  const out: string[] = [];
  for (const name of names) {
    const v = flags[name];
    if (typeof v === "string") {
      out.push(...v.split(",").map((s) => s.trim()).filter(Boolean));
    } else if (Array.isArray(v)) {
      for (const item of v) {
        out.push(...item.split(",").map((s) => s.trim()).filter(Boolean));
      }
    }
  }
  return out;
}

export function flagNum(flags: ParsedArgs["flags"], ...names: string[]): number | undefined {
  const s = flagStr(flags, ...names);
  if (s === undefined) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}
