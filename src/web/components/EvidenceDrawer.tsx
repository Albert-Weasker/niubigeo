import { ExternalLink, X } from "lucide-react";
import type { SanitizedEvidenceItem } from "../../sdk/index.js";
import { useI18n } from "../locales/index.js";

export function EvidenceDrawer({
  item,
  onClose,
}: {
  item: SanitizedEvidenceItem | null;
  onClose: () => void;
}) {
  const { t } = useI18n();
  if (!item) return null;

  return (
    <div className="wb-drawer-backdrop" onClick={onClose} data-testid="evidence-drawer">
      <aside className="wb-drawer" onClick={(e) => e.stopPropagation()} aria-label={t("drawer.rawAnswer")}>
        <div className="wb-drawer-head">
          <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
            <strong style={{ fontSize: 14.5 }}>{item.question}</strong>
            <div className="wb-row">
              <span className="wb-badge">{item.platform}</span>
              {item.brandStatus && (
                <span
                  className={`wb-badge${
                    ["recognized", "recommended", "top_pick"].includes(item.brandStatus) ? " is-api" : ""
                  }`}
                >
                  {item.brandStatus}
                </span>
              )}
            </div>
          </div>
          <button type="button" className="wb-btn wb-btn-sm" onClick={onClose} aria-label={t("drawer.close")}>
            <X size={14} />
          </button>
        </div>

        <div className="wb-drawer-body">
          {item.competitorsMentioned && item.competitorsMentioned.length > 0 && (
            <div>
              <div className="wb-muted" style={{ marginBottom: 6 }}>
                {t("diagnose.colCompetitors")}
              </div>
              <div className="wb-row">
                {item.competitorsMentioned.map((c) => (
                  <span key={c} className="wb-badge">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="wb-muted" style={{ marginBottom: 6 }}>
              {t("drawer.rawAnswer")}
            </div>
            <pre className="wb-pre">{item.answer || "—"}</pre>
          </div>

          <div>
            <div className="wb-muted" style={{ marginBottom: 6 }}>
              {t("drawer.citations")} ({item.citations.length})
            </div>
            {item.citations.length === 0 ? (
              <div className="wb-soft">{t("common.noData")}</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {item.citations.map((c) => (
                  <a
                    key={c.url}
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="wb-step-card"
                    style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis" }}>
                        {c.title || c.url}
                      </div>
                      <div className="wb-soft mono">{c.domain}{c.kind ? ` · ${c.kind}` : ""}</div>
                    </div>
                    <ExternalLink size={13} style={{ flexShrink: 0 }} />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
