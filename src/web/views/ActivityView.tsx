import { useEffect, useRef, useState } from "react";
import { Download, KeyRound, Plus, RefreshCw, Send, Trash2, Upload } from "lucide-react";
import type {
  AgentRun,
  AnalyticsPeriod,
  CreditLedgerEntry,
  SanitizedReportPayload,
  UsageAnalyticsResponse,
  UsageLogEntry,
  UsageTrack,
  WebhookEndpoint,
} from "../../sdk/index.js";
import { Sparkline, StackedActivityChart } from "../components/ActivityCharts.js";
import { ReportExportBar } from "../components/ReportExportBar.js";
import { useI18n } from "../locales/index.js";
import { useConnection } from "../store/connection.js";
import {
  clearCachedReports,
  deleteCachedReport,
  importCachedReportsBackup,
  listCachedReports,
  type CachedHistoryRecord,
} from "../store/history-db.js";

type SubTab = "usage" | "history" | "webhooks";

function downloadText(filename: string, content: string, mime = "text/plain; charset=utf-8"): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fmtDelta(delta: number | null | undefined): string {
  if (delta === null || delta === undefined || Number.isNaN(delta)) return "—";
  return `${delta > 0 ? "+" : ""}${delta.toFixed(1)}%`;
}

export function ActivityView({ onOpenReport }: { onOpenReport: (report: SanitizedReportPayload) => void }) {
  const { t } = useI18n();
  const { status, client } = useConnection();

  const [tab, setTab] = useState<SubTab>(status === "connected" ? "usage" : "history");
  const [period, setPeriod] = useState<AnalyticsPeriod>("monthly");
  const [track, setTrack] = useState<UsageTrack>("all");
  const [analytics, setAnalytics] = useState<UsageAnalyticsResponse | null>(null);
  const [apiLogs, setApiLogs] = useState<UsageLogEntry[]>([]);
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([]);
  const [ledger, setLedger] = useState<CreditLedgerEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // IndexedDB local history
  const [historyItems, setHistoryItems] = useState<CachedHistoryRecord[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Webhooks
  const [webhooks, setWebhooks] = useState<WebhookEndpoint[]>([]);
  const [whUrl, setWhUrl] = useState("");
  const [whEvents, setWhEvents] = useState("run.completed,agent.completed,monitoring.snapshot_completed");
  const [whDesc, setWhDesc] = useState("");
  const [rotatedSecret, setRotatedSecret] = useState<string | null>(null);
  const [deliveries, setDeliveries] = useState<Array<Record<string, unknown>>>([]);

  const loadHistory = async () => {
    setHistoryItems(await listCachedReports());
  };

  const loadUsage = async () => {
    if (status !== "connected") return;
    setLoading(true);
    setError(null);
    try {
      const [anRes, logRes, agRes, ledRes] = await Promise.all([
        client.getUsageAnalytics({ period, track }),
        client.getUsageLogs({ period, limit: 50 }),
        client.listAgentRuns({ period, limit: 30 }),
        client.getUsageLedger({ period, limit: 100 }),
      ]);
      setAnalytics(anRes);
      setApiLogs(logRes.logs ?? []);
      setAgentRuns(agRes.runs ?? []);
      setLedger(ledRes.ledger ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const loadWebhooks = async () => {
    if (status !== "connected") return;
    setError(null);
    try {
      const res = await client.listWebhooks();
      setWebhooks(res.endpoints ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  useEffect(() => {
    if (status === "connected" && tab === "usage") {
      void loadUsage();
    } else if (status === "connected" && tab === "webhooks") {
      void loadWebhooks();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, tab, period, track]);

  const handleExportLedgerCsv = async () => {
    try {
      const res = await client.exportUsageLedgerCsv({ period });
      downloadText(res.filename || `niubigeo-ledger-${period}.csv`, res.text, "text/csv; charset=utf-8");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleExportLogsCsv = async () => {
    try {
      const res = await client.exportUsageLogsCsv({ period });
      downloadText(res.filename || `niubigeo-api-logs-${period}.csv`, res.text, "text/csv; charset=utf-8");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleBackupHistory = () => {
    downloadText(
      `niubigeo-history-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify({ schemaVersion: "niubigeo-backup/v1", reports: historyItems }, null, 2),
      "application/json"
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importCachedReportsBackup(text);
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
    e.target.value = "";
  };

  const handleAddWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whUrl.trim()) return;
    setError(null);
    try {
      const created = await client.createWebhook({
        url: whUrl.trim(),
        events: whEvents.split(",").map((s) => s.trim()).filter(Boolean),
        description: whDesc.trim(),
      });
      if (created.secret) setRotatedSecret(created.secret);
      setWhUrl("");
      setWhDesc("");
      await loadWebhooks();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="wb-container">
      <div className="wb-tabs">
        <button
          type="button"
          data-testid="tab-usage"
          className={`wb-tab${tab === "usage" ? " is-active" : ""}`}
          onClick={() => setTab("usage")}
        >
          {t("activity.tabUsage")}
        </button>
        <button
          type="button"
          data-testid="tab-history"
          className={`wb-tab${tab === "history" ? " is-active" : ""}`}
          onClick={() => setTab("history")}
        >
          {t("activity.tabHistory")} ({historyItems.length})
        </button>
        <button
          type="button"
          data-testid="tab-webhooks"
          className={`wb-tab${tab === "webhooks" ? " is-active" : ""}`}
          onClick={() => setTab("webhooks")}
        >
          {t("activity.tabWebhooks")}
        </button>
      </div>

      {error && <div className="wb-banner is-error">{error}</div>}

      {/* TAB 1: OpenRouter-style Dual-Track Activity & Logs */}
      {tab === "usage" && (
        status !== "connected" ? (
          <div className="wb-card wb-muted">{t("common.needKey")}</div>
        ) : (
          <>
            <div className="wb-row" style={{ justifyContent: "space-between" }}>
              <div className="wb-row">
                <div className="wb-seg">
                  {(["daily", "weekly", "monthly", "yearly"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      data-testid={`period-${p}`}
                      className={`wb-seg-btn${period === p ? " is-active" : ""}`}
                      onClick={() => setPeriod(p)}
                    >
                      {t(`activity.period.${p}`)}
                    </button>
                  ))}
                </div>

                <div className="wb-seg">
                  {(["all", "api", "agent"] as const).map((tr) => (
                    <button
                      key={tr}
                      type="button"
                      className={`wb-seg-btn${track === tr ? " is-active" : ""}`}
                      onClick={() => setTrack(tr)}
                    >
                      {t(`activity.track.${tr}`)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="wb-row">
                <button type="button" className="wb-btn wb-btn-sm" onClick={() => void handleExportLedgerCsv()}>
                  <Download size={12} />
                  <span>{t("activity.exportCsv")}</span>
                </button>
                <button type="button" className="wb-btn wb-btn-sm" onClick={() => void loadUsage()} disabled={loading}>
                  <RefreshCw size={12} />
                  <span>{t("common.refresh")}</span>
                </button>
              </div>
            </div>

            {analytics && (
              <>
                {/* 5 Sparkline KPI Cards */}
                <section className="wb-grid-5">
                  <div className="wb-kpi">
                    <div className="wb-kpi-top">
                      <span>{t("activity.kpiApiCredits")}</span>
                      <span className="mono tabular">{fmtDelta(analytics.overview.api_spend.delta_pct)}</span>
                    </div>
                    <div className="wb-kpi-val tabular">{analytics.overview.api_spend.credits.toLocaleString()}</div>
                    <div className="wb-kpi-foot">
                      <span className="wb-badge is-api">API</span>
                      <Sparkline values={analytics.overview.api_spend.sparkline} tone="api" />
                    </div>
                  </div>

                  <div className="wb-kpi">
                    <div className="wb-kpi-top">
                      <span>{t("activity.kpiAgentCredits")}</span>
                      <span className="mono tabular">{fmtDelta(analytics.overview.agent_spend.delta_pct)}</span>
                    </div>
                    <div className="wb-kpi-val tabular">{analytics.overview.agent_spend.credits.toLocaleString()}</div>
                    <div className="wb-kpi-foot">
                      <span className="wb-badge is-agent">Agent</span>
                      <Sparkline values={analytics.overview.agent_spend.sparkline} tone="agent" />
                    </div>
                  </div>

                  <div className="wb-kpi">
                    <div className="wb-kpi-top">
                      <span>{t("activity.kpiRequests")}</span>
                      <span className="mono tabular">{analytics.overview.requests.success_rate}% ok</span>
                    </div>
                    <div className="wb-kpi-val tabular">{analytics.overview.requests.total.toLocaleString()}</div>
                    <div className="wb-kpi-foot">
                      <span className="wb-soft tabular">
                        {analytics.overview.requests.api_requests} / {analytics.overview.requests.agent_runs}
                      </span>
                      <Sparkline values={analytics.overview.requests.sparkline} tone="ink" />
                    </div>
                  </div>

                  <div className="wb-kpi">
                    <div className="wb-kpi-top">
                      <span>{t("activity.kpiCache")}</span>
                      <span className="mono tabular">{fmtDelta(analytics.overview.cache_hit_rate.delta_pct)}</span>
                    </div>
                    <div className="wb-kpi-val tabular">{analytics.overview.cache_hit_rate.rate}%</div>
                    <div className="wb-kpi-foot">
                      <span className="wb-soft tabular">
                        {analytics.overview.cache_hit_rate.hits}/{analytics.overview.cache_hit_rate.eligible}
                      </span>
                      <Sparkline values={analytics.overview.cache_hit_rate.sparkline} tone="api" />
                    </div>
                  </div>

                  <div className="wb-kpi">
                    <div className="wb-kpi-top">
                      <span>{t("activity.kpiAvg")}</span>
                      <span className="mono tabular">API / Agent</span>
                    </div>
                    <div className="wb-kpi-val tabular" style={{ fontSize: 19 }}>
                      {analytics.overview.avg_cost.api_avg_credits} / {analytics.overview.avg_cost.agent_avg_credits}
                    </div>
                    <div className="wb-kpi-foot">
                      <span className="wb-soft">cr / call</span>
                      <Sparkline values={analytics.overview.avg_cost.sparkline_api} tone="ink" />
                    </div>
                  </div>
                </section>

                {/* Stacked Dual-Track Bar Chart */}
                <section className="wb-card">
                  <div className="wb-card-head">
                    <h2 className="wb-card-title">{t("activity.chartTitle")}</h2>
                    {analytics.source === "client_aggregated" && <span className="wb-badge">client aggregated</span>}
                  </div>
                  <StackedActivityChart
                    data={analytics.timeseries ?? []}
                    track={track}
                    apiLabel={t("activity.track.api")}
                    agentLabel={t("activity.track.agent")}
                  />
                </section>
              </>
            )}

            {/* Physically separated Atomic API Request Logs */}
            <section className="wb-card">
              <div className="wb-card-head">
                <h2 className="wb-card-title">{t("activity.apiLogs")} ({apiLogs.length})</h2>
                <button type="button" className="wb-btn wb-btn-sm" onClick={() => void handleExportLogsCsv()}>
                  <Download size={12} />
                  <span>CSV</span>
                </button>
              </div>
              <div className="wb-table-wrap">
                <table className="wb-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Method</th>
                      <th>Route</th>
                      <th className="wb-num">Status</th>
                      <th className="wb-num">Credits</th>
                      <th className="wb-num">Latency</th>
                    </tr>
                  </thead>
                  <tbody>
                    {apiLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="wb-muted">{t("common.noData")}</td>
                      </tr>
                    ) : (
                      apiLogs.map((l, idx) => (
                        <tr key={l.request_id || idx}>
                          <td className="mono" style={{ fontSize: 12 }}>{(l.created_at || "").slice(0, 19).replace("T", " ")}</td>
                          <td className="mono">{l.method}</td>
                          <td className="mono" style={{ fontSize: 12 }}>{l.route}</td>
                          <td className="wb-num">
                            <span className={`wb-badge${l.status_code >= 400 ? " is-danger" : " is-api"}`}>
                              {l.status_code}
                            </span>
                          </td>
                          <td className="wb-num">{l.credits_settled ?? 0}</td>
                          <td className="wb-num">{l.latency_ms !== undefined ? `${l.latency_ms}ms` : "—"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Physically separated Managed Agent Runs */}
            <section className="wb-card">
              <div className="wb-card-head">
                <h2 className="wb-card-title">{t("activity.agentLogs")} ({agentRuns.length})</h2>
              </div>
              <div className="wb-table-wrap">
                <table className="wb-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Run ID</th>
                      <th>Goal</th>
                      <th>Status</th>
                      <th className="wb-num">Steps</th>
                      <th className="wb-num">Credits</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agentRuns.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="wb-muted">{t("common.noData")}</td>
                      </tr>
                    ) : (
                      agentRuns.map((r) => {
                        const id = r.agent_run_id || r.id || "";
                        return (
                          <tr key={id}>
                            <td className="mono" style={{ fontSize: 12 }}>{(r.created_at || "").slice(0, 19).replace("T", " ")}</td>
                            <td className="mono" style={{ fontSize: 12 }}>{id.slice(0, 12)}</td>
                            <td>{(r.goal || "").slice(0, 64)}</td>
                            <td><span className="wb-badge is-agent">{r.status}</span></td>
                            <td className="wb-num">{r.steps_completed ?? 0}</td>
                            <td className="wb-num">{r.credits_charged ?? 0}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Credit Ledger */}
            <section className="wb-card">
              <div className="wb-card-head">
                <h2 className="wb-card-title">{t("activity.ledger")} ({ledger.length})</h2>
              </div>
              <div className="wb-table-wrap">
                <table className="wb-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Kind</th>
                      <th>Stage</th>
                      <th className="wb-num">Delta</th>
                      <th className="wb-num">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="wb-muted">{t("common.noData")}</td>
                      </tr>
                    ) : (
                      ledger.map((row, idx) => (
                        <tr key={row.id || idx}>
                          <td className="mono" style={{ fontSize: 12 }}>{(row.created_at || "").slice(0, 19).replace("T", " ")}</td>
                          <td><span className="wb-badge">{row.kind}</span></td>
                          <td className="mono" style={{ fontSize: 12 }}>{row.stage || "—"}</td>
                          <td className="wb-num">{row.delta > 0 ? `+${row.delta}` : row.delta}</td>
                          <td className="wb-num">{row.balance_after ?? "—"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )
      )}

      {/* TAB 2: IndexedDB Local History & Sanitized Exports */}
      {tab === "history" && (
        <section className="wb-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="wb-card-head" style={{ marginBottom: 0 }}>
            <h2 className="wb-card-title">{t("activity.localHistory")}</h2>
            <div className="wb-row">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                style={{ display: "none" }}
                onChange={handleImportFile}
              />
              <button type="button" className="wb-btn wb-btn-sm" onClick={() => fileInputRef.current?.click()}>
                <Upload size={12} />
                <span>{t("activity.importBackup")}</span>
              </button>
              <button
                type="button"
                className="wb-btn wb-btn-sm"
                disabled={historyItems.length === 0}
                onClick={handleBackupHistory}
              >
                <Download size={12} />
                <span>{t("activity.exportBackup")}</span>
              </button>
              <button
                type="button"
                className="wb-btn wb-btn-sm wb-btn-danger"
                disabled={historyItems.length === 0}
                onClick={async () => {
                  await clearCachedReports();
                  await loadHistory();
                }}
              >
                <Trash2 size={12} />
                <span>{t("activity.clearHistory")}</span>
              </button>
            </div>
          </div>

          {historyItems.length === 0 ? (
            <div className="wb-muted">{t("activity.noHistory")}</div>
          ) : (
            <div className="wb-table-wrap">
              <table className="wb-table">
                <thead>
                  <tr>
                    <th>Brand / Target</th>
                    <th>Mode</th>
                    <th className="wb-num">Mention</th>
                    <th>Saved</th>
                    <th>Export</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {historyItems.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <button
                          type="button"
                          style={{ fontWeight: 500, textAlign: "left" }}
                          onClick={() => onOpenReport(item.report)}
                        >
                          {item.brandName}
                        </button>
                        <div className="mono wb-soft">{item.target}</div>
                      </td>
                      <td><span className="wb-badge">{item.sourceMode}</span></td>
                      <td className="wb-num">
                        {item.report.summary.mentionRate !== null ? `${item.report.summary.mentionRate}%` : "—"}
                      </td>
                      <td className="mono wb-soft" style={{ fontSize: 12 }}>
                        {item.savedAt.slice(0, 19).replace("T", " ")}
                      </td>
                      <td>
                        <ReportExportBar report={item.report} />
                      </td>
                      <td className="wb-num">
                        <button
                          type="button"
                          className="wb-btn wb-btn-sm"
                          onClick={async () => {
                            await deleteCachedReport(item.id);
                            await loadHistory();
                          }}
                          aria-label="Delete"
                        >
                          <Trash2 size={12} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Outbound Webhooks */}
      {tab === "webhooks" && (
        status !== "connected" ? (
          <div className="wb-card wb-muted">{t("common.needKey")}</div>
        ) : (
          <>
            <form className="wb-card" onSubmit={handleAddWebhook} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="wb-card-title">{t("webhooks.add")}</div>
              <div className="wb-grid-2">
                <input
                  type="url"
                  className="wb-input mono"
                  placeholder={t("webhooks.url")}
                  value={whUrl}
                  onChange={(e) => setWhUrl(e.target.value)}
                  required
                />
                <input
                  type="text"
                  className="wb-input mono"
                  placeholder={t("webhooks.events")}
                  value={whEvents}
                  onChange={(e) => setWhEvents(e.target.value)}
                  required
                />
              </div>
              <div className="wb-row">
                <input
                  type="text"
                  className="wb-input"
                  style={{ flex: 1 }}
                  placeholder="Description (optional)"
                  value={whDesc}
                  onChange={(e) => setWhDesc(e.target.value)}
                />
                <button type="submit" className="wb-btn wb-btn-primary wb-btn-sm">
                  <Plus size={13} />
                  <span>{t("webhooks.add")}</span>
                </button>
              </div>
            </form>

            {rotatedSecret && (
              <div className="wb-banner mono">
                <span>Signing secret (shown once): <strong>{rotatedSecret}</strong></span>
                <button type="button" className="wb-btn wb-btn-sm" onClick={() => setRotatedSecret(null)}>
                  {t("drawer.close")}
                </button>
              </div>
            )}

            <div className="wb-table-wrap">
              <table className="wb-table">
                <thead>
                  <tr>
                    <th>URL</th>
                    <th>Events</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {webhooks.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="wb-muted">{t("common.noData")}</td>
                    </tr>
                  ) : (
                    webhooks.map((w) => {
                      const id = w.id || w.endpoint_id || "";
                      return (
                        <tr key={id}>
                          <td>
                            <div className="mono" style={{ fontSize: 12.5 }}>{w.url}</div>
                            {w.description && <div className="wb-soft">{w.description}</div>}
                          </td>
                          <td className="mono" style={{ fontSize: 11.5 }}>{(w.events ?? []).join(", ")}</td>
                          <td>
                            <span className={`wb-badge${w.active ? " is-api" : ""}`}>
                              {w.active ? "active" : "paused"}
                            </span>
                          </td>
                          <td className="wb-num">
                            <div className="wb-row" style={{ justifyContent: "flex-end" }}>
                              <button
                                type="button"
                                className="wb-btn wb-btn-sm"
                                onClick={async () => {
                                  const res = await client.rotateWebhookSecret(id);
                                  if (res.secret) setRotatedSecret(res.secret);
                                }}
                              >
                                <KeyRound size={11} />
                                <span>{t("webhooks.rotate")}</span>
                              </button>
                              <button
                                type="button"
                                className="wb-btn wb-btn-sm"
                                onClick={async () => {
                                  await client.testWebhook(id);
                                  const d = await client.listWebhookDeliveries(id);
                                  setDeliveries(d.deliveries ?? []);
                                }}
                              >
                                <Send size={11} />
                                <span>{t("webhooks.test")}</span>
                              </button>
                              <button
                                type="button"
                                className="wb-btn wb-btn-sm"
                                onClick={async () => {
                                  const d = await client.listWebhookDeliveries(id);
                                  setDeliveries(d.deliveries ?? []);
                                }}
                              >
                                {t("webhooks.deliveries")}
                              </button>
                              <button
                                type="button"
                                className="wb-btn wb-btn-sm wb-btn-danger"
                                onClick={async () => {
                                  await client.deleteWebhook(id);
                                  await loadWebhooks();
                                }}
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {deliveries.length > 0 && (
              <section className="wb-card">
                <div className="wb-card-head">
                  <h2 className="wb-card-title">{t("webhooks.deliveries")}</h2>
                </div>
                <pre className="wb-pre">{JSON.stringify(deliveries, null, 2)}</pre>
              </section>
            )}
          </>
        )
      )}
    </div>
  );
}
