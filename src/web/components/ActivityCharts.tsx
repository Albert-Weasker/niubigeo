import { useId, useMemo, useState } from "react";
import type { UsageTimeseriesBucket, UsageTrack } from "../../sdk/index.js";

export function Sparkline({
  values,
  tone = "ink",
  ariaLabel,
}: {
  values: number[];
  tone?: "api" | "agent" | "ink";
  ariaLabel?: string;
}) {
  const gradId = useId().replace(/:/g, "");
  const { linePath, areaPath, hasData } = useMemo(() => {
    const pts = values.length > 0 ? values : [0, 0];
    const w = 96;
    const h = 26;
    const padY = 3;
    const maxV = Math.max(...pts, 0);
    if (maxV <= 0) {
      return { linePath: `M 0 ${h - padY} L ${w} ${h - padY}`, areaPath: "", hasData: false };
    }
    const denom = Math.max(pts.length - 1, 1);
    const coords = pts.map((v, i) => [
      Number(((i / denom) * w).toFixed(1)),
      Number((h - padY - (Math.max(0, v) / maxV) * (h - padY * 2)).toFixed(1)),
    ]);
    const dLine = coords.map(([x, y], idx) => `${idx === 0 ? "M" : "L"} ${x} ${y}`).join(" ");
    const dArea = `${dLine} L ${w} ${h} L 0 ${h} Z`;
    return { linePath: dLine, areaPath: dArea, hasData: true };
  }, [values]);

  return (
    <svg
      className={`wb-spark is-${tone}`}
      viewBox="0 0 96 26"
      preserveAspectRatio="none"
      role="img"
      aria-label={ariaLabel || "sparkline"}
    >
      {hasData && (
        <defs>
          <linearGradient id={`spk-${gradId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.18" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
      )}
      {hasData && areaPath && <path d={areaPath} fill={`url(#spk-${gradId})`} />}
      <path
        d={linePath}
        fill="none"
        stroke="currentColor"
        strokeWidth={hasData ? 1.75 : 1.2}
        strokeOpacity={hasData ? 0.95 : 0.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StackedActivityChart({
  data,
  track,
  apiLabel,
  agentLabel,
}: {
  data: UsageTimeseriesBucket[];
  track: UsageTrack;
  apiLabel: string;
  agentLabel: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const buckets = data.length > 0 ? data : [];

  const maxTotal = useMemo(() => {
    let m = 0;
    for (const b of buckets) {
      const val =
        track === "api" ? b.api_credits : track === "agent" ? b.agent_credits : b.api_credits + b.agent_credits;
      if (val > m) m = val;
    }
    return Math.max(m, 1);
  }, [buckets, track]);

  const activeBucket = hoverIdx !== null ? buckets[hoverIdx] : null;
  const viewW = 680;
  const viewH = 160;
  const plotH = 128;
  const slotW = buckets.length > 0 ? viewW / buckets.length : viewW;
  const barW = Math.max(4, Math.min(26, slotW * 0.62));
  const stepLabel = Math.max(1, Math.ceil(buckets.length / 8));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="wb-row" style={{ justifyContent: "space-between", fontSize: 12 }}>
        <div className="wb-row" style={{ gap: 14 }}>
          {track !== "agent" && (
            <span className="wb-row" style={{ gap: 5 }}>
              <span className="wb-dot" style={{ background: "var(--track-api)" }} />
              <span className="wb-muted">{apiLabel}</span>
            </span>
          )}
          {track !== "api" && (
            <span className="wb-row" style={{ gap: 5 }}>
              <span className="wb-dot" style={{ background: "var(--track-agent)" }} />
              <span className="wb-muted">{agentLabel}</span>
            </span>
          )}
        </div>
        <div className="mono wb-muted tabular" style={{ minHeight: 18 }}>
          {activeBucket
            ? `${activeBucket.label} · ${apiLabel} ${activeBucket.api_credits} · ${agentLabel} ${activeBucket.agent_credits} (${activeBucket.api_requests} API / ${activeBucket.agent_runs} Agent)`
            : ""}
        </div>
      </div>

      <svg className="wb-bar-chart" viewBox={`0 0 ${viewW} ${viewH}`} preserveAspectRatio="none">
        {[0, 0.5, 1].map((ratio) => {
          const y = plotH - ratio * (plotH - 12);
          return (
            <line
              key={ratio}
              x1={0}
              x2={viewW}
              y1={y}
              y2={y}
              stroke="var(--border)"
              strokeDasharray={ratio === 0 ? undefined : "3 3"}
              strokeWidth={1}
            />
          );
        })}

        {buckets.map((b, i) => {
          const apiVal = track === "agent" ? 0 : b.api_credits;
          const agentVal = track === "api" ? 0 : b.agent_credits;
          const apiH = (apiVal / maxTotal) * (plotH - 12);
          const agentH = (agentVal / maxTotal) * (plotH - 12);
          const x = i * slotW + (slotW - barW) / 2;

          return (
            <g
              key={b.bucket}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: "default" }}
            >
              <rect x={i * slotW} y={0} width={slotW} height={plotH} fill="transparent" />
              {apiH > 0 && (
                <rect
                  x={x}
                  y={plotH - apiH}
                  width={barW}
                  height={apiH}
                  rx={2}
                  fill="var(--track-api)"
                  opacity={hoverIdx === null || hoverIdx === i ? 0.92 : 0.45}
                />
              )}
              {agentH > 0 && (
                <rect
                  x={x}
                  y={plotH - apiH - agentH}
                  width={barW}
                  height={agentH}
                  rx={2}
                  fill="var(--track-agent)"
                  opacity={hoverIdx === null || hoverIdx === i ? 0.92 : 0.45}
                />
              )}
              {i % stepLabel === 0 && (
                <text
                  x={x + barW / 2}
                  y={viewH - 6}
                  textAnchor="middle"
                  fill="var(--ink-3)"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                >
                  {b.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
