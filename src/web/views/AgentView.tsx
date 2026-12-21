import { useEffect, useRef, useState } from "react";
import { Play, RefreshCw, Square } from "lucide-react";
import type { AgentRun, AgentRunStep, BrandProfile } from "../../sdk/index.js";
import { useI18n } from "../locales/index.js";
import { useConnection } from "../store/connection.js";

export function AgentView() {
  const { t, locale } = useI18n();
  const { status, client, refreshAccount } = useConnection();

  const [brands, setBrands] = useState<BrandProfile[]>([]);
  const [brandId, setBrandId] = useState("");
  const [goal, setGoal] = useState("");
  const [maxCredits, setMaxCredits] = useState(30);
  const [maxSteps, setMaxSteps] = useState(8);

  const [activeRun, setActiveRun] = useState<AgentRun | null>(null);
  const [liveSteps, setLiveSteps] = useState<AgentRunStep[]>([]);
  const [history, setHistory] = useState<AgentRun[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadHistory = async () => {
    if (status !== "connected") return;
    try {
      const [bRes, aRes] = await Promise.all([
        client.listBrands().catch(() => ({ brands: [], count: 0 })),
        client.listAgentRuns({ limit: 15 }),
      ]);
      setBrands(bRes.brands ?? []);
      setHistory(aRes.runs ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  useEffect(() => {
    if (status === "connected") {
      void loadHistory();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  if (status !== "connected") {
    return (
      <div className="wb-container">
        <div className="wb-card wb-muted">{t("agent.empty")}</div>
      </div>
    );
  }

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim()) return;
    setError(null);
    setLiveSteps([]);
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const created = await client.createAgentRun(
        {
          goal: goal.trim(),
          brand_id: brandId || undefined,
          max_credits: maxCredits,
          max_steps: maxSteps,
          language: locale,
        },
        { signal: controller.signal }
      );
      setActiveRun(created);
      const runId = created.agent_run_id || created.id || "";

      if (runId) {
        for await (const ev of client.streamAgentEvents(runId, controller.signal)) {
          const d = ev.data;
          const stepObj = (d.step && typeof d.step === "object" ? (d.step as Record<string, unknown>) : d) as Record<string, unknown>;
          if (["step.started", "step.completed", "step_started", "step_completed", "step"].includes(ev.event)) {
            const stepIdx = Number(stepObj.step_index ?? d.step_index ?? 1);
            const crVal = stepObj.credits_used ?? stepObj.credits_charged ?? d.credits_used ?? d.credits_charged;
            const item: AgentRunStep = {
              step_index: stepIdx,
              tool_name: String(stepObj.tool_name ?? d.tool_name ?? d.tool ?? "tool"),
              tool_tier: stepObj.tool_tier ? String(stepObj.tool_tier) : undefined,
              status: String(stepObj.status ?? d.status ?? ev.event),
              credits_charged: crVal !== undefined ? Number(crVal) : undefined,
              output_summary: stepObj.summary ?? stepObj.output_summary ?? stepObj.output ?? d.summary,
              error: stepObj.error ? String(stepObj.error) : null,
            };
            setLiveSteps((prev) => {
              const filtered = prev.filter((s) => s.step_index !== stepIdx);
              return [...filtered, item].sort((a, b) => a.step_index - b.step_index);
            });
          } else if (ev.event === "status" && d.status) {
            setActiveRun((prev) => (prev ? { ...prev, status: String(d.status) } : prev));
          }
          if (
            [
              "agent.completed",
              "agent.failed",
              "agent.canceled",
              "agent.stopped",
              "completed",
              "failed",
              "canceled",
              "stopped_budget",
              "stopped_step_limit",
              "stopped_loop_guard",
              "done",
            ].includes(ev.event)
          ) {
            break;
          }
        }
        const finalRun = await client.getAgentRun(runId);
        setActiveRun(finalRun);
        if (Array.isArray(finalRun.steps)) {
          setLiveSteps(finalRun.steps);
        }
      }
      await loadHistory();
      void refreshAccount();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const handleCancel = async () => {
    abortRef.current?.abort();
    const runId = activeRun?.agent_run_id || activeRun?.id;
    if (runId) {
      try {
        const res = await client.cancelAgentRun(runId);
        setActiveRun(res);
      } catch {
        // ignore cancel errors if already terminal
      }
    }
    setStreaming(false);
  };

  const inspectPastRun = async (id: string) => {
    setError(null);
    try {
      const full = await client.getAgentRun(id);
      setActiveRun(full);
      setLiveSteps(full.steps ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const summaryText =
    activeRun?.executive_summary ||
    (typeof activeRun?.final_summary === "string"
      ? activeRun.final_summary
      : activeRun?.final_summary?.executive_summary);

  return (
    <div className="wb-container">
      <form className="wb-card" onSubmit={handleStart} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <textarea
          className="wb-textarea"
          placeholder={t("agent.goalPlaceholder")}
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          data-testid="agent-goal-input"
        />

        <div className="wb-row" style={{ justifyContent: "space-between" }}>
          <div className="wb-row">
            <select
              className="wb-select"
              style={{ width: 200 }}
              value={brandId}
              onChange={(e) => setBrandId(e.target.value)}
            >
              <option value="">All / Stateless</option>
              {brands.map((b) => (
                <option key={b.brand_id} value={b.brand_id}>
                  {b.brand_name}
                </option>
              ))}
            </select>

            <label className="wb-row" style={{ gap: 6 }}>
              <span className="wb-muted">{t("agent.maxCredits")}</span>
              <input
                type="number"
                min={2}
                max={500}
                className="wb-input tabular"
                style={{ width: 78 }}
                value={maxCredits}
                onChange={(e) => setMaxCredits(Number(e.target.value) || 30)}
              />
            </label>

            <label className="wb-row" style={{ gap: 6 }}>
              <span className="wb-muted">{t("agent.maxSteps")}</span>
              <input
                type="number"
                min={1}
                max={12}
                className="wb-input tabular"
                style={{ width: 64 }}
                value={maxSteps}
                onChange={(e) => setMaxSteps(Number(e.target.value) || 8)}
              />
            </label>
          </div>

          {streaming ? (
            <button type="button" className="wb-btn wb-btn-danger" onClick={() => void handleCancel()}>
              <Square size={13} />
              <span>{t("agent.cancel")}</span>
            </button>
          ) : (
            <button type="submit" className="wb-btn wb-btn-primary" disabled={!goal.trim()} data-testid="btn-start-agent">
              <Play size={13} />
              <span>{t("agent.run")}</span>
            </button>
          )}
        </div>
        {error && <div className="wb-banner is-error">{error}</div>}
      </form>

      {activeRun && (
        <div className="wb-grid-2">
          <section className="wb-card">
            <div className="wb-card-head">
              <h2 className="wb-card-title">{t("agent.steps")}</h2>
              <div className="wb-row">
                <span className="wb-badge is-agent">{activeRun.status}</span>
                <span className="mono wb-muted tabular">{activeRun.credits_charged ?? 0} cr</span>
              </div>
            </div>

            {liveSteps.length === 0 ? (
              <div className="wb-muted">{streaming ? t("common.loading") : t("common.noData")}</div>
            ) : (
              <div className="wb-step-list">
                {liveSteps.map((s) => (
                  <div key={s.step_index} className="wb-step-card">
                    <div className="wb-row" style={{ justifyContent: "space-between" }}>
                      <div className="wb-row">
                        <span className="mono wb-soft">#{s.step_index}</span>
                        <strong className="mono" style={{ fontSize: 12.5 }}>{s.tool_name}</strong>
                        <span className="wb-badge">{s.status}</span>
                      </div>
                      {s.credits_charged !== undefined && (
                        <span className="mono wb-muted tabular">{s.credits_charged} cr</span>
                      )}
                    </div>
                    {s.output_summary !== undefined && s.output_summary !== null && (
                      <pre className="wb-pre" style={{ maxHeight: 160, overflow: "auto", fontSize: 11 }}>
                        {typeof s.output_summary === "string"
                          ? s.output_summary
                          : JSON.stringify(s.output_summary, null, 2)}
                      </pre>
                    )}
                    {s.error && <div className="wb-badge is-danger">{s.error}</div>}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="wb-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="wb-card-head" style={{ marginBottom: 0 }}>
              <h2 className="wb-card-title">{t("agent.summary")}</h2>
              <span className="mono wb-soft">{(activeRun.agent_run_id || "").slice(0, 12)}</span>
            </div>

            {summaryText ? (
              <div style={{ whiteSpace: "pre-wrap", fontSize: 13.5 }}>{summaryText}</div>
            ) : (
              <div className="wb-muted">{streaming ? t("common.loading") : t("common.noData")}</div>
            )}

            {Array.isArray(activeRun.key_findings) && activeRun.key_findings.length > 0 && (
              <div>
                <div className="wb-muted" style={{ marginBottom: 6 }}>Findings</div>
                <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>
                  {activeRun.key_findings.map((f, idx) => (
                    <li key={idx}>{f}</li>
                  ))}
                </ul>
              </div>
            )}

            {Array.isArray(activeRun.recommended_actions) && activeRun.recommended_actions.length > 0 && (
              <div>
                <div className="wb-muted" style={{ marginBottom: 6 }}>Actions</div>
                <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>
                  {activeRun.recommended_actions.map((a, idx) => (
                    <li key={idx}>{a}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}

      <section className="wb-card">
        <div className="wb-card-head">
          <h2 className="wb-card-title">{t("agent.history")}</h2>
          <button type="button" className="wb-btn wb-btn-sm" onClick={() => void loadHistory()}>
            <RefreshCw size={12} />
            <span>{t("common.refresh")}</span>
          </button>
        </div>

        <div className="wb-table-wrap">
          <table className="wb-table">
            <thead>
              <tr>
                <th>Run ID</th>
                <th>Goal</th>
                <th>Status</th>
                <th className="wb-num">Steps</th>
                <th className="wb-num">Credits</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 ? (
                <tr>
                  <td colSpan={5} className="wb-muted">{t("common.noData")}</td>
                </tr>
              ) : (
                history.map((r) => {
                  const id = r.agent_run_id || r.id || "";
                  return (
                    <tr key={id} className="is-clickable" onClick={() => void inspectPastRun(id)}>
                      <td className="mono" style={{ fontSize: 12 }}>{id.slice(0, 12)}</td>
                      <td>{(r.goal || "").slice(0, 72)}</td>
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
    </div>
  );
}
