import { useEffect, useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import type { BrandProfile, SanitizedReportPayload } from "../../sdk/index.js";
import { useI18n } from "../locales/index.js";
import { useConnection } from "../store/connection.js";

type GrowthTab = "plans" | "media" | "audiences" | "repo" | "compare";

export function CompetitorsView({ currentReport }: { currentReport: SanitizedReportPayload | null }) {
  const { t } = useI18n();
  const { status, client } = useConnection();

  const [brands, setBrands] = useState<BrandProfile[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState("");
  const [competitors, setCompetitors] = useState<Array<Record<string, unknown>>>([]);
  const [selectedCompId, setSelectedCompId] = useState("");
  const [analysis, setAnalysis] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [growthTab, setGrowthTab] = useState<GrowthTab>("plans");
  const [growthInput, setGrowthInput] = useState("");
  const [compareFrom, setCompareFrom] = useState("");
  const [compareTo, setCompareTo] = useState("");
  const [growthOutput, setGrowthOutput] = useState<Record<string, unknown> | null>(null);
  const [growthBusy, setGrowthBusy] = useState(false);

  const loadData = async () => {
    if (status !== "connected") return;
    setLoading(true);
    setError(null);
    try {
      const bRes = await client.listBrands();
      setBrands(bRes.brands ?? []);
      const activeBid = selectedBrandId || bRes.brands?.[0]?.brand_id || "";
      setSelectedBrandId(activeBid);
      const cRes = activeBid
        ? await client.listBrandCompetitors(activeBid)
        : await client.listCompetitors();
      const list = cRes.competitors ?? [];
      setCompetitors(list);
      const firstCid = String(list[0]?.competitor_id ?? list[0]?.id ?? "");
      if (activeBid && firstCid) {
        setSelectedCompId(firstCid);
        const aRes = await client.getCompetitorAnalysis(activeBid, firstCid).catch(() => null);
        setAnalysis(aRes);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === "connected") {
      void loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const handleSelectComp = async (cid: string) => {
    setSelectedCompId(cid);
    if (!selectedBrandId || status !== "connected") return;
    setLoading(true);
    setError(null);
    try {
      const aRes = await client.getCompetitorAnalysis(selectedBrandId, cid);
      setAnalysis(aRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDiagnoseComp = async (cid: string) => {
    if (status !== "connected") return;
    setError(null);
    try {
      const res = await client.diagnoseCompetitor(cid);
      setGrowthOutput(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRunGrowthMatch = async () => {
    if (status !== "connected") {
      setError(t("common.needKey"));
      return;
    }
    setGrowthBusy(true);
    setError(null);
    try {
      let res: Record<string, unknown>;
      if (growthTab === "plans") {
        res = await client.matchPlans({
          brand_id: selectedBrandId || undefined,
          competitor_id: selectedCompId || undefined,
          industry: growthInput || undefined,
        });
      } else if (growthTab === "media") {
        res = await client.matchMedia({
          brand_id: selectedBrandId || undefined,
          industry: growthInput || undefined,
          batch_size: 8,
        });
      } else if (growthTab === "audiences") {
        res = await client.matchAudiences({
          brand_id: selectedBrandId || undefined,
          industry: growthInput || undefined,
        });
      } else if (growthTab === "repo") {
        res = await client.auditOpenSourceRepo({
          repo_url: growthInput.startsWith("http") ? growthInput : `https://github.com/${growthInput}`,
        });
      } else {
        res = await client.compareRuns({
          baseline_run_id: compareFrom || undefined,
          current_run_id: compareTo || undefined,
        });
      }
      setGrowthOutput(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setGrowthBusy(false);
    }
  };

  const analysisBody = (
    analysis?.attribution && typeof analysis.attribution === "object"
      ? (analysis.attribution as Record<string, unknown>)
      : analysis?.analysis && typeof analysis.analysis === "object"
        ? (analysis.analysis as Record<string, unknown>)
        : analysis
  ) as Record<string, unknown> | null;

  const sourceGaps = Array.isArray(analysisBody?.source_gap_breakdown)
    ? (analysisBody.source_gap_breakdown as Array<Record<string, unknown>>)
    : [];
  const winningDomains = Array.isArray(analysisBody?.winning_citation_domains)
    ? (analysisBody.winning_citation_domains as unknown[]).map(String)
    : [];

  return (
    <div className="wb-container">
      {status === "connected" && brands.length > 0 && (
        <div className="wb-row" style={{ justifyContent: "space-between" }}>
          <div className="wb-row">
            <select
              className="wb-select"
              style={{ width: 240 }}
              value={selectedBrandId}
              onChange={(e) => {
                setSelectedBrandId(e.target.value);
                void loadData();
              }}
            >
              {brands.map((b) => (
                <option key={b.brand_id} value={b.brand_id}>
                  {b.brand_name} ({b.root_domain})
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="wb-btn wb-btn-sm" onClick={() => void loadData()} disabled={loading}>
            <RefreshCw size={12} />
            <span>{t("common.refresh")}</span>
          </button>
        </div>
      )}

      {error && <div className="wb-banner is-error">{error}</div>}

      <div className="wb-grid-2">
        {/* Left: Competing Brands Matrix */}
        <section className="wb-card">
          <div className="wb-card-head">
            <h2 className="wb-card-title">{t("competitors.matrixTitle")}</h2>
            {currentReport && (status !== "connected" || competitors.length === 0) && (
              <span className="wb-badge">
                {currentReport.brandName} · {currentReport.sourceMode === "live" ? "live" : t("topbar.showcase")}
              </span>
            )}
          </div>

          {status === "connected" && competitors.length > 0 ? (
              <div className="wb-table-wrap">
                <table className="wb-table">
                  <thead>
                    <tr>
                      <th>Brand</th>
                      <th>Domain</th>
                      <th>Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {competitors.map((c) => {
                      const cid = String(c.competitor_id ?? c.id ?? "");
                      return (
                        <tr
                          key={cid}
                          className="is-clickable"
                          style={selectedCompId === cid ? { background: "var(--surface-2)" } : undefined}
                          onClick={() => void handleSelectComp(cid)}
                        >
                          <td style={{ fontWeight: 500 }}>{String(c.brand_name ?? c.name ?? "")}</td>
                          <td className="mono" style={{ fontSize: 12 }}>{String(c.root_domain ?? c.domain ?? "—")}</td>
                          <td><span className="wb-badge">{String(c.diagnosis_status ?? "tracked")}</span></td>
                          <td className="wb-num">
                            <button
                              type="button"
                              className="wb-btn wb-btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDiagnoseComp(cid);
                              }}
                            >
                              {t("competitors.diagnoseComp")}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
          ) : currentReport && currentReport.competitors.length > 0 ? (
            <div className="wb-table-wrap">
              <table className="wb-table">
                <thead>
                  <tr>
                    <th>Brand</th>
                    <th>Domain</th>
                    <th className="wb-num">Models</th>
                    <th className="wb-num">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {currentReport.competitors.map((c) => (
                    <tr key={c.name}>
                      <td style={{ fontWeight: 500 }}>{c.name}</td>
                      <td className="mono" style={{ fontSize: 12 }}>{c.domain || "—"}</td>
                      <td className="wb-num">{c.mentions ?? "—"}</td>
                      <td className="wb-num">{c.sharePct !== null && c.sharePct !== undefined ? `${c.sharePct}%` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="wb-muted">{t("competitors.empty")}</div>
          )}
        </section>

        {/* Right: Concrete Third-Party High-Authority Source Gaps */}
        <section className="wb-card">
          <div className="wb-card-head">
            <h2 className="wb-card-title">{t("competitors.gapsTitle")}</h2>
          </div>

          {status === "connected" && (sourceGaps.length > 0 || winningDomains.length > 0) ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {sourceGaps.map((g, i) => (
                <div key={i} className="wb-step-card">
                  <div className="wb-row" style={{ justifyContent: "space-between" }}>
                    <strong className="mono" style={{ fontSize: 12.5 }}>
                      {String(g.domain ?? g.channel ?? g.source_type ?? "Source")}
                    </strong>
                    {g.priority ? <span className="wb-badge is-agent">{String(g.priority)}</span> : null}
                  </div>
                  <div className="wb-muted">{String(g.url ?? g.summary ?? g.reason ?? g.gap ?? "")}</div>
                </div>
              ))}
              {winningDomains.map((dom) => (
                <div key={dom} className="wb-step-card" style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <span className="mono" style={{ fontSize: 12.5 }}>{dom}</span>
                  <span className="wb-badge">competitor citation</span>
                </div>
              ))}
            </div>
          ) : currentReport && currentReport.citations.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {currentReport.citations.map((c) => (
                <a
                  key={c.url}
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="wb-step-card"
                  style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 500, fontSize: 13 }}>{c.title || c.url}</div>
                    <div className="mono wb-soft">{c.domain}{c.kind ? ` · ${c.kind}` : ""}</div>
                  </div>
                  <ExternalLink size={13} style={{ flexShrink: 0 }} />
                </a>
              ))}
            </div>
          ) : (
            <div className="wb-muted">{t("common.noData")}</div>
          )}
        </section>
      </div>

      {/* Growth & Counter-Strategy Match */}
      <section className="wb-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="wb-card-head" style={{ marginBottom: 0 }}>
          <h2 className="wb-card-title">{t("competitors.growthTitle")}</h2>
        </div>

        <div className="wb-tabs">
          {(
            [
              ["plans", "competitors.tabPlans"],
              ["media", "competitors.tabMedia"],
              ["audiences", "competitors.tabAudiences"],
              ["repo", "competitors.tabRepo"],
              ["compare", "competitors.tabCompare"],
            ] as const
          ).map(([id, key]) => (
            <button
              key={id}
              type="button"
              className={`wb-tab${growthTab === id ? " is-active" : ""}`}
              onClick={() => setGrowthTab(id)}
            >
              {t(key)}
            </button>
          ))}
        </div>

        <div className="wb-row">
          {growthTab === "compare" ? (
            <>
              <input
                className="wb-input mono"
                style={{ flex: 1 }}
                placeholder="baseline_run_id"
                value={compareFrom}
                onChange={(e) => setCompareFrom(e.target.value)}
              />
              <input
                className="wb-input mono"
                style={{ flex: 1 }}
                placeholder="current_run_id"
                value={compareTo}
                onChange={(e) => setCompareTo(e.target.value)}
              />
            </>
          ) : (
            <input
              className="wb-input"
              style={{ flex: 1 }}
              placeholder={
                growthTab === "repo"
                  ? "owner/repo or https://github.com/owner/repo"
                  : "Industry, topic, or keywords (optional when brand selected)"
              }
              value={growthInput}
              onChange={(e) => setGrowthInput(e.target.value)}
            />
          )}

          <button
            type="button"
            className="wb-btn wb-btn-primary wb-btn-sm"
            disabled={growthBusy || status !== "connected"}
            onClick={() => void handleRunGrowthMatch()}
          >
            {growthBusy ? t("common.loading") : t("competitors.runMatch")}
          </button>
        </div>

        {growthOutput && <pre className="wb-pre">{JSON.stringify(growthOutput, null, 2)}</pre>}
      </section>

      {/* Restrained native link for human source execution */}
      <div className="wb-banner">
        <span className="wb-muted">{t("competitors.humanService")}</span>
        <a
          href="https://niubigeo.ai/pricing?utm_source=github&utm_medium=workbench_competitors"
          target="_blank"
          rel="noopener noreferrer"
          className="wb-row"
          style={{ fontWeight: 500, gap: 5 }}
        >
          <span>{t("competitors.humanServiceLink")}</span>
          <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}
