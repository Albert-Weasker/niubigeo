import { Download } from "lucide-react";
import {
  exportReportCsv,
  exportReportHtml,
  exportReportJson,
  exportReportMarkdown,
  type SanitizedReportPayload,
} from "../../sdk/index.js";
import { useI18n } from "../locales/index.js";

function triggerDownload(filename: string, content: string, mime: string): void {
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

export function ReportExportBar({ report }: { report: SanitizedReportPayload }) {
  const { t } = useI18n();
  const slug = report.target.replace(/[^a-z0-9.-]+/gi, "-").toLowerCase();

  return (
    <div className="wb-row">
      <button
        type="button"
        className="wb-btn wb-btn-sm"
        data-testid="export-html"
        onClick={() => triggerDownload(`niubigeo-${slug}.html`, exportReportHtml(report), "text/html; charset=utf-8")}
      >
        <Download size={12} />
        <span>{t("export.html")}</span>
      </button>
      <button
        type="button"
        className="wb-btn wb-btn-sm"
        data-testid="export-md"
        onClick={() => triggerDownload(`niubigeo-${slug}.md`, exportReportMarkdown(report), "text/markdown; charset=utf-8")}
      >
        <Download size={12} />
        <span>{t("export.md")}</span>
      </button>
      <button
        type="button"
        className="wb-btn wb-btn-sm"
        data-testid="export-csv"
        onClick={() => triggerDownload(`niubigeo-${slug}.csv`, exportReportCsv(report), "text/csv; charset=utf-8")}
      >
        <Download size={12} />
        <span>{t("export.csv")}</span>
      </button>
      <button
        type="button"
        className="wb-btn wb-btn-sm"
        data-testid="export-json"
        onClick={() => triggerDownload(`niubigeo-${slug}.json`, exportReportJson(report), "application/json; charset=utf-8")}
      >
        <Download size={12} />
        <span>{t("export.json")}</span>
      </button>
    </div>
  );
}
