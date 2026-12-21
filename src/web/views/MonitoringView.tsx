import { useEffect, useState } from "react";
import { Play, Pause, Plus, RefreshCw } from "lucide-react";
import type { BrandProfile } from "../../sdk/index.js";
import { useI18n } from "../locales/index.js";
import { useConnection } from "../store/connection.js";

export function MonitoringView() {
  const { t } = useI18n();
  const { status, client } = useConnection();

  const [brands, setBrands] = useState<BrandProfile[]>([]);
  const [brandId, setBrandId] = useState("");
  const [dashboard, setDashboard] = useState<Record<string, unknown> | null>(null);
  const [diffResult, setDiffResult] = useState<Record<string, unknown> | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMonitoring = async (targetBrandId?: string) => {
    if (status !== "connected") return;
    setBusy(true);
    setError(null);
    try {
      const bRes = await client.listBrands();
      setBrands(bRes.brands ?? []);
      const activeId = targetBrandId || brandId || bRes.brands?.[0]?.brand_id || "";
      setBrandId(activeId);
      if (activeId) {
        const dash = await client.getBrandMonitoring(activeId);
        setDashboard(dash);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (status === "connected") {
      void loadMonitoring();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  if (status !== "connected") {
    return (
      <div className="wb-container">
        <div className="wb-card wb-muted">{t("monitoring.empty")}</div>
      </div>
    );
  }

  const baselines = Array.isArray(dashboard?.baselines)
    ? (dashboard.baselines as Array<Record<string, unknown>>)
    : [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandId) return;
    setError(null);
    try {
      await client.createBaseline({
        target_type: "brand",
        brand_id: brandId,
        baseline_title: newTitle.trim() || "Fixed Baseline",
      });
      setNewTitle("");
      await loadMonitoring(brandId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleToggle = async (id: string, currentStatus: string) => {
    setError(null);
    try {
      await client.updateBaseline(id, { status: currentStatus === "paused" ? "active" : "paused" });
      await loadMonitoring(brandId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleTrigger = async (id: string) => {
    setError(null);
    try {
      await client.triggerSnapshot(id);
      await loadMonitoring(brandId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDiff = async (id: string) => {
    setError(null);
    try {
      const diff = await client.diffBaseline(id);
      setDiffResult(diff);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="wb-container">
      <div className="wb-row" style={{ justifyContent: "space-between" }}>
        <div className="wb-row">
          <span className="wb-muted">{t("monitoring.brandLabel")}</span>
          <select
            className="wb-select"
            style={{ width: 240 }}
            value={brandId}
            onChange={(e) => {
              setBrandId(e.target.value);
              void loadMonitoring(e.target.value);
            }}
          >
            {brands.map((b) => (
              <option key={b.brand_id} value={b.brand_id}>
                {b.brand_name} ({b.root_domain})
              </option>
            ))}
          </select>
        </div>

        <button type="button" className="wb-btn wb-btn-sm" onClick={() => void loadMonitoring(brandId)} disabled={busy}>
          <RefreshCw size={12} />
          <span>{t("common.refresh")}</span>
        </button>
      </div>

      <form className="wb-card wb-row" onSubmit={handleCreate}>
        <input
          className="wb-input"
          style={{ flex: 1 }}
          placeholder="Baseline title (e.g. Weekly Core Queries)"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
        />
        <button type="submit" className="wb-btn wb-btn-primary wb-btn-sm" disabled={!brandId}>
          <Plus size={13} />
          <span>{t("monitoring.create")}</span>
        </button>
      </form>

      {error && <div className="wb-banner is-error">{error}</div>}

      <div className="wb-table-wrap">
        <table className="wb-table">
          <thead>
            <tr>
              <th>{t("monitoring.title")}</th>
              <th>Status</th>
              <th className="wb-num">Snapshots</th>
              <th className="wb-num">Est. Credits</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {baselines.length === 0 ? (
              <tr>
                <td colSpan={5} className="wb-muted">
                  {t("common.noData")}
                </td>
              </tr>
            ) : (
              baselines.map((b) => {
                const bid = String(b.baseline_id ?? b.id ?? "");
                const st = String(b.status ?? "active");
                return (
                  <tr key={bid}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{String(b.baseline_title ?? "Baseline")}</div>
                      <div className="mono wb-soft">{bid.slice(0, 12)}</div>
                    </td>
                    <td>
                      <span className={`wb-badge${st === "active" ? " is-api" : ""}`}>{st}</span>
                    </td>
                    <td className="wb-num">{String(b.snapshot_count ?? b.total_snapshots ?? 0)}</td>
                    <td className="wb-num">{String(b.estimated_credits_per_run ?? "—")}</td>
                    <td className="wb-num">
                      <div className="wb-row" style={{ justifyContent: "flex-end" }}>
                        <button type="button" className="wb-btn wb-btn-sm" onClick={() => void handleTrigger(bid)}>
                          <Play size={11} />
                          <span>{t("monitoring.trigger")}</span>
                        </button>
                        <button type="button" className="wb-btn wb-btn-sm" onClick={() => void handleDiff(bid)}>
                          {t("monitoring.diff")}
                        </button>
                        <button type="button" className="wb-btn wb-btn-sm" onClick={() => void handleToggle(bid, st)}>
                          <Pause size={11} />
                          <span>{st === "paused" ? t("monitoring.resume") : t("monitoring.pause")}</span>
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

      {diffResult && (
        <section className="wb-card">
          <div className="wb-card-head">
            <h2 className="wb-card-title">{t("monitoring.diff")}</h2>
          </div>
          <pre className="wb-pre">{JSON.stringify(diffResult, null, 2)}</pre>
        </section>
      )}
    </div>
  );
}
