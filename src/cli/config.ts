import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { DEFAULT_API_BASE_URL, normalizeBaseUrl } from "../sdk/index.js";

export interface CliConfigFile {
  apiKey?: string;
  apiUrl?: string;
  updatedAt?: string;
}

export function getConfigPath(): string {
  const custom = process.env.NIUBIGEO_CONFIG_PATH?.trim();
  if (custom) return custom;
  const xdg = process.env.XDG_CONFIG_HOME?.trim();
  const base = xdg || join(homedir(), ".config");
  return join(base, "niubigeo", "config.json");
}

export function loadCliConfig(): CliConfigFile {
  const path = getConfigPath();
  if (!existsSync(path)) return {};
  try {
    const raw = readFileSync(path, "utf8");
    const parsed = JSON.parse(raw) as CliConfigFile;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCliConfig(next: CliConfigFile): string {
  const path = getConfigPath();
  const dir = dirname(path);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const payload: CliConfigFile = {
    ...loadCliConfig(),
    ...next,
    updatedAt: new Date().toISOString(),
  };
  writeFileSync(path, JSON.stringify(payload, null, 2) + "\n", { mode: 0o600 });
  try {
    chmodSync(path, 0o600);
  } catch {
    // ignore on platforms without POSIX chmod
  }
  return path;
}

export function clearCliConfig(): boolean {
  const path = getConfigPath();
  if (!existsSync(path)) return false;
  rmSync(path, { force: true });
  return true;
}

export function resolveRuntimeAuth(flags: { key?: string; apiUrl?: string }): {
  apiKey: string;
  apiUrl: string;
  keySource: "flag" | "env" | "config" | "none";
} {
  const cfg = loadCliConfig();
  const flagKey = flags.key?.trim();
  const envKey = process.env.NIUBIGEO_API_KEY?.trim();
  const cfgKey = cfg.apiKey?.trim();

  const apiKey = flagKey || envKey || cfgKey || "";
  const keySource = flagKey ? "flag" : envKey ? "env" : cfgKey ? "config" : "none";

  const apiUrl = normalizeBaseUrl(
    flags.apiUrl?.trim() ||
      process.env.NIUBIGEO_API_URL?.trim() ||
      process.env.NIUBIGEO_BASE_URL?.trim() ||
      cfg.apiUrl?.trim() ||
      DEFAULT_API_BASE_URL
  );

  return { apiKey, apiUrl, keySource };
}
