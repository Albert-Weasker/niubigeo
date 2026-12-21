import { useMemo, useRef, useState } from "react";
import { Bookmark, ExternalLink, Play, Square } from "lucide-react";
import {
  normalizeLiveReport,
  parseTarget,
  type SanitizedEvidenceItem,
  type SanitizedReportPayload,
} from "../../sdk/index.js";
import { EvidenceDrawer } from "../components/EvidenceDrawer.js";
import { ReportExportBar } from "../components/ReportExportBar.js";
import { useI18n } from "../locales/index.js";
import { SHOWCASE_INDEX, getShowcaseCase, showcaseToSanitizedReport } from "../showcase/loader.js";
import { useConnection } from "../store/connection.js";
import { saveCachedReport } from "../store/history-db.js";

function fmtPct(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `${v.toFixed(1)}%`;
}

export function DiagnoseView({
  activeReport,
  onSelectReport,
  selectedShowcaseId,
  onSelectShowcase,
}: {
  activeReport: SanitizedReportPayload | null;
  onSelectReport: (r: SanitizedReportPayload) => void;
  selectedShowcaseId: string;
  onSelectShowcase: (id: string) => void;
}) {
  const { t, locale } = useI18n();
  const { status, client, platforms, refreshAccount } = useConnection();

  const [targetInput, setTargetInput] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(["chatgpt", "perplexity", "claude", "gemini"]);
  const [runMode, setRunMode] = useState<"full" | "atomic">("full");
  const [running, setRunning] = useState(false);
  const [progressLog, setProgressLog] = useState<string[]>([]);
  const [estimateText, setEstimateText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [drawerItem, setDrawerItem] = useState<SanitizedEvidenceItem | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const detectedKind = useMemo(() => {
    if (!targetInput.trim()) return null;
    try {
      return parseTarget(targetInput).kind;
    } catch {
      return null;
    }
  }, [targetInput]);

  const currentReport = useMemo(() => {
    if (activeReport) return activeReport;
    const doc = getShowcaseCase(selectedShowcaseId) ?? getShowcaseCase("R04");
    return doc ? showcaseToSanitizedReport(doc) : null;
  }, [activeReport, selectedShowcaseId]);

  const togglePlatform = (id: string) => {
    setSelectedPlatforms((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleEstimate = async () => {
    if (status !== "connected") return;
    setError(null);
    try {
      const est =
        runMode === "atomic"
          ? await client.estimateProbe({ platforms: selectedPlatforms, prompt_count: 6 })
          : await client.estimateRun({ platforms: selectedPlatforms, question_count: 6 });
      const cr = est.estimated_credits ?? est.hold_credits ?? est.credits ?? "—";
      setEstimateText(`~${cr} ${t("topbar.creditsLeft")}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status !== "connected") {
      setError(t("common.needKey"));
      return;
    }
    let parsed;
    try {
      parsed = parseTarget(targetInput);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setError(null);
    setProgressLog([]);
    const log = (line: string) => setProgressLog((prev) => [...prev.slice(-14), line]);

    try {
      let report: SanitizedReportPayload;
      if (runMode === "atomic" || parsed.kind === "opensource_repo") {
        log(`1/4 context/profile · ${parsed.url}`);
        const prof = await client.extractContextProfile(
          { target: { type: parsed.kind, url: parsed.url, brand_name: parsed.brandName } },
          { signal: controller.signal }
        );
        const contextId = String(prof.context_id ?? "");
        const brandName = String((prof.profile as Record<string, unknown> | undefined)?.brand_name ?? parsed.brandName);

        log("2/4 context/prompts");
        const prRes = await client.contextPrompts(
          { mode: "generate", context_id: contextId || undefined, count: 6 },
          { signal: controller.signal }
        );
        const promptSetId = String(prRes.prompt_set_id ?? "");

        log(`3/4 probes (${selectedPlatforms.join(", ")})`);
        const probe = await client.createProbe(
          { prompt_set_id: promptSetId || undefined, platforms: selectedPlatforms },
          { signal: controller.signal }
        );
        const probeId = String(probe.probe_id ?? "");
        if (probeId) {
          for await (const ev of client.streamProbeEvents(probeId, controller.signal)) {
            log(`probe · ${ev.event}${ev.data.completed !== undefined ? ` (${ev.data.completed}/${ev.data.total ?? ""})` : ""}`);
            if (ev.event === "completed" || ev.event === "failed" || ev.event === "done") break;
          }
        }

        log("4/4 analyses");
        const [analysis, probeDetail] = await Promise.all([
          client.createAnalysis(
            {
              brand_name: brandName,
              brand_domain: parsed.domain,
              context_id: contextId || undefined,
              probe_id: probeId || undefined,
            },
            { signal: controller.signal }
          ),
          probeId ? client.getProbe(probeId, controller.signal).catch(() => null) : Promise.resolve(null),
        ]);
        const merged = {
          ...analysis,
          ...(probeDetail && Array.isArray(probeDetail.samples) ? { samples: probeDetail.samples } : {}),
        };
        report = normalizeLiveReport(merged, { target: parsed.domain, brandName });
      } else {
        log(`1/3 brands · ${parsed.domain}`);
        const created = await client.createBrand(
          { brand_name: parsed.brandName, domain: parsed.domain, default_ai_platforms: selectedPlatforms },
          { signal: controller.signal }
        );
        log(`2/3 runs · ${created.brand.brand_id.slice(0, 8)}`);
        const launched = await client.createRun(
          { brand_id: created.brand.brand_id, mode: "retest", platforms: selectedPlatforms },
          { signal: controller.signal }
        );
        for await (const ev of client.streamRunEvents(launched.run_id, controller.signal)) {
          const phase = String(ev.data.phase ?? ev.data.status ?? ev.event);
          log(`run · ${phase}`);
          if (ev.event === "completed" || ev.event === "failed" || ev.event === "done") break;
        }
        log("3/3 report");
        const rawReport = await client.getRunReport(launched.run_id, controller.signal);
        report = normalizeLiveReport(rawReport, { target: parsed.domain, brandName: created.brand.brand_name });
      }

      onSelectReport(report);
      await saveCachedReport(report);
      void refreshAccount();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  };

  const handleSaveToLocal = async () => {
    if (!currentReport) return;
    await saveCachedReport(currentReport);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="wb-container">
      <form className="wb-card" onSubmit={handleRun} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="wb-row" style={{ flexWrap: "nowrap" }}>
          <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
            <input
              type="text"
              className="wb-input mono"
              placeholder={t("diagnose.inputPlaceholder")}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              data-testid="diagnose-target-input"
            />
          </div>

          {detectedKind && (
            <span className="wb-badge is-api" data-testid="target-kind-badge">
              {detectedKind === "opensource_repo" ? t("diagnose.typeRepo") : t("diagnose.typeDomain")}
            </span>
          )}

          <div className="wb-seg">
            <button
              type="button"
              className={`wb-seg-btn${runMode === "full" ? " is-active" : ""}`}
              onClick={() => setRunMode("full")}
            >
              {t("diagnose.modeFull")}
            </button>
            <button
              type="button"
              className={`wb-seg-btn${runMode === "atomic" ? " is-active" : ""}`}
              onClick={() => setRunMode("atomic")}
            >
              {t("diagnose.modeAtomic")}
            </button>
          </div>

          {status === "connected" && (
            <button type="button" className="wb-btn wb-btn-sm" onClick={() => void handleEstimate()} disabled={running}>
              {t("diagnose.estimate")}
            </button>
          )}

          {running ? (
            <button
              type="button"
              className="wb-btn wb-btn-danger"
              onClick={() => abortRef.current?.abort()}
            >
              <Square size={13} />
              <span>{t("agent.cancel")}</span>
            </button>
          ) : (
            <button
              type="submit"
              className="wb-btn wb-btn-primary"
              disabled={!targetInput.trim() || selectedPlatforms.length === 0}
              data-testid="btn-run-diagnose"
            >
              <Play size={13} />
              <span>{t("diagnose.run")}</span>
            </button>
          )}
        </div>

        <div className="wb-row" style={{ justifyContent: "space-between" }}>
          <div className="wb-row" style={{ gap: 6 }}>
            {platforms.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`wb-chip${selectedPlatforms.includes(p.id) ? " is-selected" : ""}`}
                onClick={() => togglePlatform(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
          {estimateText && <span className="mono wb-muted tabular">{estimateText}</span>}
        </div>

        {progressLog.length > 0 && (
          <div className="wb-pre" style={{ padding: "8px 12px", fontSize: 11.5 }}>
            {progressLog.join("\n")}
          </div>
        )}
        {error && <div className="wb-banner is-error">{error}</div>}
      </form>

      {status !== "connected" && (
        <div className="wb-banner" data-testid="showcase-banner">
          <span>{t("diagnose.showcaseBanner")}</span>
          <a
            href="https://niubigeo.ai/platform?utm_source=github&utm_medium=workbench_banner"
            target="_blank"
            rel="noopener noreferrer"
            className="wb-row"
            style={{ fontWeight: 500, gap: 4 }}
          >
            <span>niubigeo.ai/platform</span>
            <ExternalLink size={12} />
          </a>
        </div>
      )}

      {/* 20 real archived showcase selector */}
      <div className="wb-showcase-strip" aria-label="Showcase cases" data-testid="showcase-strip">
        {SHOWCASE_INDEX.map((item) => {
          const active = !activeReport && selectedShowcaseId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`showcase-${item.id}`}
              className={`wb-chip${active ? " is-selected" : ""}`}
              onClick={() => onSelectShowcase(item.id)}
            >
              <span>{item.brandName}</span>
              <span className="mono" style={{ opacity: 0.7, fontSize: 11 }}>
                {item.category[locale]}
              </span>
            </button>
          );
        })}
      </div>

      {currentReport && (
        <>
          <div className="wb-row" style={{ justifyContent: "space-between" }}>
            <div className="wb-row">
              <strong style={{ fontSize: 18, letterSpacing: "-0.02em" }}>{currentReport.brandName}</strong>
              <span className="mono wb-muted">{currentReport.target}</span>
              <span className="wb-badge">{currentReport.sourceMode}</span>
            </div>
            <div className="wb-row">
              <button type="button" className="wb-btn wb-btn-sm" onClick={() => void handleSaveToLocal()}>
                <Bookmark size={12} />
                <span>{savedNotice ? "Saved" : "Cache"}</span>
              </button>
              <ReportExportBar report={currentReport} />
            </div>
          </div>

          <section className="wb-grid-4">
            <div className="wb-kpi">
              <span className="wb-kpi-top">{t("diagnose.kpiMention")}</span>
              <span className="wb-kpi-val tabular">{fmtPct(currentReport.summary.mentionRate)}</span>
            </div>
            <div className="wb-kpi">
              <span className="wb-kpi-top">{t("diagnose.kpiRecommend")}</span>
              <span className="wb-kpi-val tabular">{fmtPct(currentReport.summary.recommendationRate)}</span>
            </div>
            <div className="wb-kpi">
              <span className="wb-kpi-top">{t("diagnose.kpiTopPick")}</span>
              <span className="wb-kpi-val tabular">{fmtPct(currentReport.summary.topPickRate)}</span>
            </div>
            <div className="wb-kpi">
              <span className="wb-kpi-top">{t("diagnose.kpiCitations")}</span>
              <span className="wb-kpi-val tabular">{currentReport.summary.thirdPartyCitations}</span>
            </div>
          </section>

          {currentReport.platforms.length > 0 && (
            <div className="wb-table-wrap">
              <table className="wb-table">
                <thead>
                  <tr>
                    <th>{t("diagnose.colPlatform")}</th>
                    <th className="wb-num">{t("diagnose.colMention")}</th>
                    <th className="wb-num">{t("diagnose.colRecommend")}</th>
                    <th className="wb-num">{t("diagnose.colTopPick")}</th>
                    <th>{t("diagnose.colStatus")}</th>
                  </tr>
                </thead>
                <tbody>
                  {currentReport.platforms.map((p) => (
                    <tr key={p.platform}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{p.platform}</div>
                        {p.summary && <div className="wb-soft">{p.summary}</div>}
                      </td>
                      <td className="wb-num">{fmtPct(p.mentionRate)}</td>
                      <td className="wb-num">{fmtPct(p.recommendationRate)}</td>
                      <td className="wb-num">{fmtPct(p.topPickRate)}</td>
                      <td>
                        <span className="wb-badge">{p.status ?? "completed"}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="wb-row" style={{ justifyContent: "space-between" }}>
              <h2 className="wb-card-title">
                {t("diagnose.evidence")} ({currentReport.evidence.length})
              </h2>
            </div>

            <div className="wb-table-wrap">
              <table className="wb-table">
                <thead>
                  <tr>
                    <th>{t("diagnose.colQuestion")}</th>
                    <th>{t("diagnose.colPlatform")}</th>
                    <th>{t("diagnose.colStatus")}</th>
                    <th>{t("diagnose.colCompetitors")}</th>
                    <th className="wb-num">{t("diagnose.colCitations")}</th>
                  </tr>
                </thead>
                <tbody>
                  {currentReport.evidence.map((ev, idx) => (
                    <tr
                      key={`${ev.platform}-${ev.question}-${idx}`}
                      className="is-clickable"
                      data-testid={`evidence-row-${idx}`}
                      onClick={() => setDrawerItem(ev)}
                    >
                      <td style={{ fontWeight: 500 }}>{ev.question}</td>
                      <td className="mono" style={{ fontSize: 12 }}>{ev.platform}</td>
                      <td>
                        <span className="wb-badge">{ev.brandStatus || "—"}</span>
                      </td>
                      <td className="wb-muted">
                        {ev.competitorsMentioned && ev.competitorsMentioned.length > 0
                          ? ev.competitorsMentioned.slice(0, 4).join(", ")
                          : "—"}
                      </td>
                      <td className="wb-num">{ev.citations.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <EvidenceDrawer item={drawerItem} onClose={() => setDrawerItem(null)} />
    </div>
  );
}
