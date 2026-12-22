import { sanitizePublicPayload } from "./sanitize.js";
import type { SanitizedReportPayload } from "./types.js";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeCsvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  // Neutralize spreadsheet formula injection from untrusted evidence text:
  // a leading =, +, - or @ (after optional whitespace) would otherwise be
  // evaluated as a formula when the CSV is opened in Excel or Sheets.
  const firstMeaningful = s.replace(/^[\s\uFEFF]+/, "");
  const safe = /^[=+\-@]/.test(firstMeaningful) ? `'${s}` : s;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function fmtPct(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `${Number(v).toFixed(1)}%`;
}

/**
 * Normalizes any live /v1/runs/{id}/report, /v1/analyses/{id}, or Showcase case
 * into the strict public allowlist schema before exporting.
 */
export function buildSanitizedReport(input: SanitizedReportPayload): SanitizedReportPayload {
  return sanitizePublicPayload({
    schemaVersion: "niubigeo-report/v1",
    exportedAt: input.exportedAt || new Date().toISOString(),
    target: input.target,
    brandName: input.brandName,
    sourceMode: input.sourceMode,
    summary: {
      mentionRate: input.summary.mentionRate,
      recommendationRate: input.summary.recommendationRate,
      topPickRate: input.summary.topPickRate,
      modelsTested: input.summary.modelsTested,
      answersAnalyzed: input.summary.answersAnalyzed,
      competitorsFound: input.summary.competitorsFound,
      thirdPartyCitations: input.summary.thirdPartyCitations,
    },
    platforms: input.platforms.map((p) => ({
      platform: p.platform,
      mentionRate: p.mentionRate ?? null,
      recommendationRate: p.recommendationRate ?? null,
      topPickRate: p.topPickRate ?? null,
      status: p.status ?? "completed",
      summary: p.summary,
    })),
    competitors: input.competitors.map((c) => ({
      name: c.name,
      domain: c.domain,
      sharePct: c.sharePct ?? null,
      mentions: c.mentions,
    })),
    citations: input.citations.map((c) => ({
      url: c.url,
      domain: c.domain,
      title: c.title,
      kind: c.kind,
      mentions: c.mentions,
    })),
    evidence: input.evidence.map((e) => ({
      question: e.question,
      platform: e.platform,
      brandStatus: e.brandStatus,
      competitorsMentioned: e.competitorsMentioned ?? [],
      answer: e.answer,
      citations: (e.citations ?? []).map((c) => ({
        url: c.url,
        domain: c.domain,
        title: c.title,
        kind: c.kind,
      })),
    })),
  });
}

export function exportReportJson(report: SanitizedReportPayload): string {
  return JSON.stringify(buildSanitizedReport(report), null, 2);
}

export function exportReportMarkdown(report: SanitizedReportPayload): string {
  const safe = buildSanitizedReport(report);
  const lines: string[] = [];
  lines.push(`# AI Visibility Report — ${safe.brandName} (${safe.target})`);
  lines.push("");
  lines.push(`- Exported: \`${safe.exportedAt}\``);
  lines.push(`- Mode: \`${safe.sourceMode}\``);
  lines.push(`- Mention Rate: **${fmtPct(safe.summary.mentionRate)}**`);
  lines.push(`- Recommendation Rate: **${fmtPct(safe.summary.recommendationRate)}**`);
  lines.push(`- Top-Pick Rate: **${fmtPct(safe.summary.topPickRate)}**`);
  lines.push(`- Models Tested: \`${safe.summary.modelsTested}\` · Answers: \`${safe.summary.answersAnalyzed}\` · Third-party Citations: \`${safe.summary.thirdPartyCitations}\``);
  lines.push("");

  if (safe.platforms.length > 0) {
    lines.push("## Platform Breakdown");
    lines.push("");
    lines.push("| Platform | Mention | Recommendation | Top Pick | Status |");
    lines.push("| :--- | ---: | ---: | ---: | :--- |");
    for (const p of safe.platforms) {
      lines.push(
        `| ${p.platform} | ${fmtPct(p.mentionRate)} | ${fmtPct(p.recommendationRate)} | ${fmtPct(p.topPickRate)} | ${p.status ?? "completed"} |`
      );
    }
    lines.push("");
  }

  if (safe.competitors.length > 0) {
    lines.push("## Competitors Detected");
    lines.push("");
    lines.push("| Competitor | Domain | Mentions | Share |");
    lines.push("| :--- | :--- | ---: | ---: |");
    for (const c of safe.competitors) {
      lines.push(`| ${c.name} | ${c.domain || "—"} | ${c.mentions ?? "—"} | ${fmtPct(c.sharePct)} |`);
    }
    lines.push("");
  }

  if (safe.citations.length > 0) {
    lines.push("## Third-Party Citation Sources");
    lines.push("");
    for (const c of safe.citations) {
      const label = c.title ? `${c.title} (${c.domain})` : c.domain;
      lines.push(`- [${label}](${c.url})${c.kind ? ` \`${c.kind}\`` : ""}`);
    }
    lines.push("");
  }

  if (safe.evidence.length > 0) {
    lines.push("## Raw Answer Evidence");
    lines.push("");
    for (const ev of safe.evidence) {
      lines.push(`### ${ev.question} — ${ev.platform}`);
      if (ev.brandStatus) lines.push(`Status: \`${ev.brandStatus}\``);
      if (ev.competitorsMentioned && ev.competitorsMentioned.length > 0) {
        lines.push(`Competitors mentioned: ${ev.competitorsMentioned.join(", ")}`);
      }
      lines.push("");
      lines.push("```text");
      lines.push(ev.answer.slice(0, 3000));
      lines.push("```");
      lines.push("");
    }
  }

  lines.push("---");
  lines.push(
    "Generated with NiubiGEO · https://niubigeo.ai?utm_source=github&utm_medium=report_md · Platform API: https://niubigeo.ai/platform?utm_source=github&utm_medium=report_md"
  );
  return lines.join("\n");
}

export function exportReportCsv(report: SanitizedReportPayload): string {
  const safe = buildSanitizedReport(report);
  const headers = ["target", "brand", "platform", "question", "brand_status", "competitors", "citations", "answer_excerpt"];
  const rows = safe.evidence.map((ev) => [
    safe.target,
    safe.brandName,
    ev.platform,
    ev.question,
    ev.brandStatus ?? "",
    (ev.competitorsMentioned ?? []).join("; "),
    ev.citations.map((c) => c.url).join("; "),
    ev.answer.replace(/\s+/g, " ").slice(0, 500),
  ]);
  return [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.map(escapeCsvCell).join(","))].join("\n");
}

/**
 * Generates a completely self-contained, zero-dependency, offline HTML report
 * with zero API keys or internal metadata.
 */
export function exportReportHtml(report: SanitizedReportPayload): string {
  const safe = buildSanitizedReport(report);

  const platformRows = safe.platforms
    .map(
      (p) => `<tr>
        <td><strong>${escapeHtml(p.platform)}</strong>${p.summary ? `<div class="muted">${escapeHtml(p.summary)}</div>` : ""}</td>
        <td class="num">${escapeHtml(fmtPct(p.mentionRate))}</td>
        <td class="num">${escapeHtml(fmtPct(p.recommendationRate))}</td>
        <td class="num">${escapeHtml(fmtPct(p.topPickRate))}</td>
        <td><span class="pill">${escapeHtml(p.status ?? "completed")}</span></td>
      </tr>`
    )
    .join("");

  const compRows = safe.competitors
    .map(
      (c) => `<tr>
        <td><strong>${escapeHtml(c.name)}</strong></td>
        <td class="mono">${escapeHtml(c.domain || "—")}</td>
        <td class="num">${c.mentions !== undefined ? escapeHtml(String(c.mentions)) : "—"}</td>
        <td class="num">${escapeHtml(fmtPct(c.sharePct))}</td>
      </tr>`
    )
    .join("");

  const citeItems = safe.citations
    .map(
      (c) => `<li>
        <a href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.title || c.url)}</a>
        <span class="mono muted">${escapeHtml(c.domain)}</span>
        ${c.kind ? `<span class="pill">${escapeHtml(c.kind)}</span>` : ""}
      </li>`
    )
    .join("");

  const evidenceBlocks = safe.evidence
    .map(
      (ev) => `<details class="evidence">
        <summary>
          <span class="ev-q">${escapeHtml(ev.question)}</span>
          <span class="pill">${escapeHtml(ev.platform)}</span>
          ${ev.brandStatus ? `<span class="pill">${escapeHtml(ev.brandStatus)}</span>` : ""}
        </summary>
        <div class="ev-body">
          ${ev.competitorsMentioned && ev.competitorsMentioned.length > 0 ? `<div class="muted" style="margin-bottom:8px">Competitors: ${escapeHtml(ev.competitorsMentioned.join(", "))}</div>` : ""}
          <pre>${escapeHtml(ev.answer)}</pre>
          ${ev.citations.length > 0 ? `<ul class="cite-list">${ev.citations.map((c) => `<li><a href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.title || c.url)}</a> <span class="mono muted">${escapeHtml(c.domain)}</span></li>`).join("")}</ul>` : ""}
        </div>
      </details>`
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>NiubiGEO Report · ${escapeHtml(safe.brandName)}</title>
<style>
  :root {
    --bg: #FAF9F5;
    --card: #FFFFFF;
    --ink: #141413;
    --ink-2: #5C5B55;
    --line: #E8E6DC;
    --accent: #2F6F55;
    --mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
    --sans: ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', sans-serif;
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font-family: var(--sans); font-size: 14px; line-height: 1.6; }
  .wrap { max-width: 980px; margin: 0 auto; padding: 36px 24px 64px; }
  header { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; border-bottom: 1px solid var(--line); padding-bottom: 18px; margin-bottom: 24px; flex-wrap: wrap; }
  h1 { margin: 0; font-size: 24px; font-weight: 600; letter-spacing: -0.02em; }
  h2 { margin: 28px 0 12px; font-size: 15px; font-weight: 600; letter-spacing: -0.01em; }
  .meta { color: var(--ink-2); font-size: 12px; font-family: var(--mono); }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-bottom: 24px; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 16px; }
  .kpi-label { font-size: 12px; color: var(--ink-2); margin-bottom: 6px; }
  .kpi-val { font-size: 26px; font-weight: 600; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
  table { width: 100%; border-collapse: collapse; background: var(--card); border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
  th, td { padding: 10px 14px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
  th { font-size: 12px; font-weight: 500; color: var(--ink-2); background: #F4F2EC; }
  tr:last-child td { border-bottom: 0; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .mono { font-family: var(--mono); font-size: 12px; }
  .muted { color: var(--ink-2); font-size: 12px; }
  .pill { display: inline-block; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--line); font-size: 11px; color: var(--ink-2); background: var(--bg); }
  .cite-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
  .cite-list li { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
  .cite-list a { color: var(--accent); text-decoration: none; font-weight: 500; }
  .cite-list a:hover { text-decoration: underline; }
  details.evidence { background: var(--card); border: 1px solid var(--line); border-radius: 10px; margin-bottom: 10px; }
  details.evidence summary { cursor: pointer; padding: 12px 14px; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; font-weight: 500; }
  .ev-q { flex: 1; min-width: 220px; }
  .ev-body { padding: 0 14px 14px; border-top: 1px solid var(--line); padding-top: 12px; }
  pre { margin: 0; padding: 12px; background: var(--bg); border: 1px solid var(--line); border-radius: 8px; white-space: pre-wrap; word-break: break-word; font-family: var(--mono); font-size: 12px; line-height: 1.55; }
  footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid var(--line); color: var(--ink-2); font-size: 12px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
  footer a { color: var(--ink); text-decoration: none; }
  @media print { body { background: #fff; } .card, table, details.evidence { break-inside: avoid; } }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>${escapeHtml(safe.brandName)}</h1>
      <div class="meta">${escapeHtml(safe.target)} · ${escapeHtml(safe.sourceMode)}</div>
    </div>
    <div class="meta">${escapeHtml(safe.exportedAt)}</div>
  </header>

  <section class="kpis">
    <div class="card"><div class="kpi-label">Mention Rate</div><div class="kpi-val">${escapeHtml(fmtPct(safe.summary.mentionRate))}</div></div>
    <div class="card"><div class="kpi-label">Recommendation Rate</div><div class="kpi-val">${escapeHtml(fmtPct(safe.summary.recommendationRate))}</div></div>
    <div class="card"><div class="kpi-label">Top-Pick Rate</div><div class="kpi-val">${escapeHtml(fmtPct(safe.summary.topPickRate))}</div></div>
    <div class="card"><div class="kpi-label">Models / Citations</div><div class="kpi-val">${escapeHtml(String(safe.summary.modelsTested))} / ${escapeHtml(String(safe.summary.thirdPartyCitations))}</div></div>
  </section>

  ${safe.platforms.length > 0 ? `<h2>Platform Breakdown</h2><table><thead><tr><th>Platform</th><th class="num">Mention</th><th class="num">Recommendation</th><th class="num">Top Pick</th><th>Status</th></tr></thead><tbody>${platformRows}</tbody></table>` : ""}
  ${safe.competitors.length > 0 ? `<h2>Competitors Detected</h2><table><thead><tr><th>Competitor</th><th>Domain</th><th class="num">Mentions</th><th class="num">Share</th></tr></thead><tbody>${compRows}</tbody></table>` : ""}
  ${safe.citations.length > 0 ? `<h2>Third-Party Citations</h2><div class="card"><ul class="cite-list">${citeItems}</ul></div>` : ""}
  ${safe.evidence.length > 0 ? `<h2>Raw Answer Evidence (${safe.evidence.length})</h2>${evidenceBlocks}` : ""}

  <footer>
    <span>Generated with NiubiGEO · <a href="https://niubigeo.ai?utm_source=github&amp;utm_medium=report_html" target="_blank" rel="noopener noreferrer">niubigeo.ai</a> · <a href="https://niubigeo.ai/platform?utm_source=github&amp;utm_medium=report_html" target="_blank" rel="noopener noreferrer">Platform API</a></span>
    <span class="mono">Sanitized public evidence export · Zero credentials included</span>
  </footer>
</div>
</body>
</html>`;
}
