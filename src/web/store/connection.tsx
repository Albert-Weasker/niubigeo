import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_API_BASE_URL,
  NiubiGEOClient,
  maskApiKey,
  normalizeBaseUrl,
  type AccountMeResponse,
  type PlatformCatalogItem,
} from "../../sdk/index.js";

export type KeyStorageMode = "localStorage" | "memory";
export type ThemePreference = "light" | "dark" | "system";

const KEY_STORAGE = "niubigeo_api_key";
const URL_STORAGE = "niubigeo_api_url";
const MODE_STORAGE = "niubigeo_key_storage_mode";
const THEME_STORAGE = "niubigeo_theme";

export const DEFAULT_PLATFORMS: PlatformCatalogItem[] = [
  { id: "chatgpt", label: "ChatGPT", group: "global" },
  { id: "perplexity", label: "Perplexity", group: "global" },
  { id: "claude", label: "Claude", group: "global" },
  { id: "gemini", label: "Gemini", group: "global" },
  { id: "deepseek", label: "DeepSeek", group: "cn" },
  { id: "doubao", label: "Doubao", group: "cn" },
  { id: "kimi", label: "Kimi", group: "cn" },
  { id: "qwen", label: "Qwen", group: "cn" },
  { id: "hunyuan", label: "Tencent Yuanbao", group: "cn" },
];

interface ConnectionContextValue {
  apiKey: string;
  maskedKey: string;
  apiUrl: string;
  storageMode: KeyStorageMode;
  status: "disconnected" | "connecting" | "connected" | "error";
  errorMessage: string | null;
  account: AccountMeResponse | null;
  platforms: PlatformCatalogItem[];
  client: NiubiGEOClient;
  connect: (key: string, url: string, mode: KeyStorageMode) => Promise<boolean>;
  disconnect: () => void;
  refreshAccount: () => Promise<void>;
  themePref: ThemePreference;
  setThemePref: (pref: ThemePreference) => void;
}

const ConnectionContext = createContext<ConnectionContextValue | null>(null);

function readStorage(key: string, fallback = ""): string {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

export function ConnectionProvider({ children }: { children: React.ReactNode }) {
  const [storageMode, setStorageMode] = useState<KeyStorageMode>(() =>
    readStorage(MODE_STORAGE) === "memory" ? "memory" : "localStorage"
  );
  const [apiKey, setApiKey] = useState<string>(() =>
    readStorage(MODE_STORAGE) === "memory" ? "" : readStorage(KEY_STORAGE)
  );
  const [apiUrl, setApiUrl] = useState<string>(() => normalizeBaseUrl(readStorage(URL_STORAGE, DEFAULT_API_BASE_URL)));
  const [status, setStatus] = useState<"disconnected" | "connecting" | "connected" | "error">(
    apiKey ? "connecting" : "disconnected"
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [account, setAccount] = useState<AccountMeResponse | null>(null);
  const [platforms, setPlatforms] = useState<PlatformCatalogItem[]>(DEFAULT_PLATFORMS);
  const [themePref, setThemePrefState] = useState<ThemePreference>(() => {
    const saved = readStorage(THEME_STORAGE, "system");
    return saved === "light" || saved === "dark" || saved === "system" ? saved : "system";
  });

  const applyTheme = useCallback((pref: ThemePreference) => {
    const dark =
      pref === "dark" ||
      (pref === "system" && typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.dataset.themePref = pref;
  }, []);

  const setThemePref = useCallback(
    (pref: ThemePreference) => {
      setThemePrefState(pref);
      try {
        localStorage.setItem(THEME_STORAGE, pref);
      } catch {
        // ignore
      }
      applyTheme(pref);
    },
    [applyTheme]
  );

  useEffect(() => {
    applyTheme(themePref);
    if (themePref !== "system" || typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => applyTheme("system");
    mq.addEventListener?.("change", listener);
    return () => mq.removeEventListener?.("change", listener);
  }, [themePref, applyTheme]);

  const client = useMemo(() => new NiubiGEOClient({ apiKey, baseUrl: apiUrl }), [apiKey, apiUrl]);

  const verifyConnection = useCallback(async (key: string, url: string, silent = false): Promise<boolean> => {
    const cleanKey = key.trim();
    const cleanUrl = normalizeBaseUrl(url);
    if (!cleanKey) {
      setAccount(null);
      setStatus("disconnected");
      setErrorMessage(null);
      return false;
    }
    if (!silent) {
      setStatus("connecting");
    }
    setErrorMessage(null);
    const probeClient = new NiubiGEOClient({ apiKey: cleanKey, baseUrl: cleanUrl });
    try {
      const me = await probeClient.getMe();
      setAccount(me);
      setStatus("connected");
      probeClient
        .getPlatforms()
        .then((res) => {
          if (Array.isArray(res.platforms) && res.platforms.length > 0) {
            setPlatforms(res.platforms);
          }
        })
        .catch(() => {});
      return true;
    } catch (err) {
      if (!silent) {
        setAccount(null);
        setStatus("error");
      }
      setErrorMessage(err instanceof Error ? err.message : String(err));
      return false;
    }
  }, []);

  useEffect(() => {
    if (apiKey) {
      void verifyConnection(apiKey, apiUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connect = useCallback(
    async (key: string, url: string, mode: KeyStorageMode): Promise<boolean> => {
      const cleanKey = key.trim();
      const cleanUrl = normalizeBaseUrl(url);
      setStorageMode(mode);
      setApiKey(cleanKey);
      setApiUrl(cleanUrl);
      try {
        localStorage.setItem(URL_STORAGE, cleanUrl);
        localStorage.setItem(MODE_STORAGE, mode);
        if (mode === "localStorage" && cleanKey) {
          localStorage.setItem(KEY_STORAGE, cleanKey);
        } else {
          localStorage.removeItem(KEY_STORAGE);
        }
      } catch {
        // ignore storage restrictions
      }
      return verifyConnection(cleanKey, cleanUrl);
    },
    [verifyConnection]
  );

  const disconnect = useCallback(() => {
    setApiKey("");
    setAccount(null);
    setStatus("disconnected");
    setErrorMessage(null);
    try {
      localStorage.removeItem(KEY_STORAGE);
    } catch {
      // ignore
    }
  }, []);

  const refreshAccount = useCallback(async () => {
    if (!apiKey) return;
    await verifyConnection(apiKey, apiUrl, true);
  }, [apiKey, apiUrl, verifyConnection]);

  const value = useMemo<ConnectionContextValue>(
    () => ({
      apiKey,
      maskedKey: maskApiKey(apiKey),
      apiUrl,
      storageMode,
      status,
      errorMessage,
      account,
      platforms,
      client,
      connect,
      disconnect,
      refreshAccount,
      themePref,
      setThemePref,
    }),
    [apiKey, apiUrl, storageMode, status, errorMessage, account, platforms, client, connect, disconnect, refreshAccount, themePref, setThemePref]
  );

  return <ConnectionContext.Provider value={value}>{children}</ConnectionContext.Provider>;
}

export function useConnection(): ConnectionContextValue {
  const ctx = useContext(ConnectionContext);
  if (!ctx) throw new Error("useConnection must be used within ConnectionProvider");
  return ctx;
}
