import { useState } from "react";
import { ExternalLink, KeyRound, LogOut, RefreshCw, X } from "lucide-react";
import { useI18n } from "../locales/index.js";
import { useConnection, type KeyStorageMode } from "../store/connection.js";
import type { ViewId } from "./Sidebar.js";

const VIEW_TITLE_KEY: Record<ViewId, "nav.diagnose" | "nav.leads" | "nav.competitors" | "nav.monitoring" | "nav.agent" | "nav.activity"> = {
  diagnose: "nav.diagnose",
  leads: "nav.leads",
  competitors: "nav.competitors",
  monitoring: "nav.monitoring",
  agent: "nav.agent",
  activity: "nav.activity",
};

export function TopBar({ activeView }: { activeView: ViewId }) {
  const { t } = useI18n();
  const {
    apiKey,
    maskedKey,
    apiUrl,
    storageMode,
    status,
    errorMessage,
    account,
    connect,
    disconnect,
    refreshAccount,
  } = useConnection();

  const [open, setOpen] = useState(false);
  const [draftKey, setDraftKey] = useState(apiKey);
  const [draftUrl, setDraftUrl] = useState(apiUrl);
  const [draftMode, setDraftMode] = useState<KeyStorageMode>(storageMode);
  const [submitting, setSubmitting] = useState(false);

  const openModal = () => {
    setDraftKey(apiKey);
    setDraftUrl(apiUrl);
    setDraftMode(storageMode);
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await connect(draftKey, draftUrl, draftMode);
    setSubmitting(false);
    if (ok) {
      setOpen(false);
    }
  };

  return (
    <>
      <header className="wb-topbar">
        <div className="wb-topbar-left">
          <h1 className="wb-view-title">{t(VIEW_TITLE_KEY[activeView])}</h1>
          <span className="wb-badge wb-oss-badge" data-testid="oss-workbench-badge">
            {t("topbar.ossWorkbench")}
          </span>
          {status !== "connected" && <span className="wb-badge">{t("topbar.showcase")}</span>}
          {status === "connected" && account && (
            <span className="wb-badge mono">Tier {account.usage_tier}</span>
          )}
        </div>

        <div className="wb-topbar-right">
          <a
            className="wb-link-btn wb-cloud-link"
            data-testid="cloud-platform-link"
            href="https://niubigeo.ai?utm_source=github&utm_medium=workbench_topbar"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>{t("topbar.cloudPlatform")}</span>
            <ExternalLink size={12} />
          </a>
          {status === "connected" && account ? (
            <>
              <button
                type="button"
                className="wb-key-pill tabular"
                data-testid="api-key-pill"
                onClick={openModal}
              >
                <span className="wb-dot is-ok" />
                <span>{t("topbar.connected")}</span>
                <span className="wb-soft">·</span>
                <strong>{account.credits.available.toLocaleString()}</strong>
                <span className="wb-muted">{t("topbar.creditsLeft")}</span>
              </button>
              <button
                type="button"
                className="wb-link-btn"
                title={t("common.refresh")}
                onClick={() => void refreshAccount()}
              >
                <RefreshCw size={13} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="wb-key-pill"
                data-testid="api-key-pill"
                onClick={openModal}
              >
                <span className={`wb-dot${status === "error" ? " is-err" : status === "connecting" ? " is-warn" : ""}`} />
                <KeyRound size={13} />
                <span>{status === "connecting" ? t("topbar.connecting") : t("topbar.enterKey")}</span>
              </button>
              <a
                className="wb-link-btn"
                href="https://niubigeo.ai/platform?utm_source=github&utm_medium=workbench_topbar"
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>{t("topbar.getKey")}</span>
                <ExternalLink size={12} />
              </a>
            </>
          )}
        </div>
      </header>

      {open && (
        <div className="wb-popover-backdrop" onClick={() => setOpen(false)}>
          <div className="wb-popover" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t("topbar.keyTitle")}>
            <div className="wb-row" style={{ justifyContent: "space-between" }}>
              <strong style={{ fontSize: 14 }}>{t("topbar.keyTitle")}</strong>
              <button type="button" onClick={() => setOpen(false)} aria-label={t("drawer.close")}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                <span className="wb-muted">{t("topbar.apiKeyLabel")}</span>
                <input
                  type="password"
                  className="wb-input mono"
                  placeholder="ngk_live_..."
                  value={draftKey}
                  onChange={(e) => setDraftKey(e.target.value)}
                  autoFocus
                  data-testid="input-api-key"
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                <div className="wb-row" style={{ justifyContent: "space-between" }}>
                  <span className="wb-muted">{t("topbar.apiUrlLabel")}</span>
                  <div className="wb-row" style={{ gap: 4 }}>
                    <button
                      type="button"
                      className="wb-chip"
                      style={{ height: 22, fontSize: 11 }}
                      onClick={() => setDraftUrl("https://api.niubigeo.ai")}
                    >
                      {t("topbar.prodPreset")}
                    </button>
                    <button
                      type="button"
                      className="wb-chip"
                      style={{ height: 22, fontSize: 11 }}
                      onClick={() => setDraftUrl("http://127.0.0.1:8100")}
                    >
                      {t("topbar.localPreset")}
                    </button>
                  </div>
                </div>
                <input
                  type="url"
                  className="wb-input mono"
                  value={draftUrl}
                  onChange={(e) => setDraftUrl(e.target.value)}
                  data-testid="input-api-url"
                />
              </label>

              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                <span className="wb-muted">{t("topbar.storageLabel")}</span>
                <div className="wb-seg" style={{ width: "fit-content" }}>
                  <button
                    type="button"
                    className={`wb-seg-btn${draftMode === "localStorage" ? " is-active" : ""}`}
                    onClick={() => setDraftMode("localStorage")}
                  >
                    {t("topbar.storageLocal")}
                  </button>
                  <button
                    type="button"
                    className={`wb-seg-btn${draftMode === "memory" ? " is-active" : ""}`}
                    onClick={() => setDraftMode("memory")}
                  >
                    {t("topbar.storageMemory")}
                  </button>
                </div>
              </div>

              {errorMessage && <div className="wb-banner is-error">{errorMessage}</div>}

              {account && (
                <div className="wb-banner mono" style={{ fontSize: 12 }}>
                  <span>{maskedKey} · {account.workspace.name}</span>
                  <strong>{account.credits.available.toLocaleString()} {t("topbar.creditsLeft")}</strong>
                </div>
              )}

              <div className="wb-row" style={{ justifyContent: "space-between", marginTop: 4 }}>
                {apiKey ? (
                  <button
                    type="button"
                    className="wb-btn wb-btn-sm wb-btn-danger"
                    onClick={() => {
                      disconnect();
                      setDraftKey("");
                      setOpen(false);
                    }}
                  >
                    <LogOut size={13} />
                    <span>{t("topbar.disconnect")}</span>
                  </button>
                ) : (
                  <a
                    href="https://niubigeo.ai/platform?utm_source=github&utm_medium=workbench_topbar"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="wb-muted"
                    style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                  >
                    <span>niubigeo.ai/platform</span>
                    <ExternalLink size={12} />
                  </a>
                )}

                <button
                  type="submit"
                  className="wb-btn wb-btn-primary wb-btn-sm"
                  disabled={submitting || !draftKey.trim()}
                  data-testid="btn-connect-key"
                >
                  {submitting ? t("topbar.connecting") : t("topbar.connect")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
