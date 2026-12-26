import { useEffect, useMemo, useState } from "react";
import type { SanitizedReportPayload } from "../sdk/index.js";
import { Sidebar, type ViewId } from "./components/Sidebar.js";
import { TopBar } from "./components/TopBar.js";
import { I18nProvider } from "./locales/index.js";
import { getShowcaseCase, showcaseToSanitizedReport } from "./showcase/loader.js";
import { ConnectionProvider } from "./store/connection.js";
import { ActivityView } from "./views/ActivityView.js";
import { AgentView } from "./views/AgentView.js";
import { CompetitorsView } from "./views/CompetitorsView.js";
import { DiagnoseView } from "./views/DiagnoseView.js";
import { LeadsView } from "./views/LeadsView.js";
import { MonitoringView } from "./views/MonitoringView.js";

const VALID_VIEWS: ViewId[] = ["diagnose", "leads", "competitors", "monitoring", "agent", "activity"];

function readViewFromHash(): ViewId {
  if (typeof window === "undefined") return "diagnose";
  const clean = window.location.hash.replace(/^#\/?/, "").split("?")[0] as ViewId;
  return VALID_VIEWS.includes(clean) ? clean : "diagnose";
}

function WorkbenchShell() {
  const [activeView, setActiveView] = useState<ViewId>(readViewFromHash);
  const [selectedShowcaseId, setSelectedShowcaseId] = useState<string>("R04"); // PostHog by default
  const [liveReport, setLiveReport] = useState<SanitizedReportPayload | null>(null);

  useEffect(() => {
    const onHash = () => setActiveView(readViewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const navigate = (v: ViewId) => {
    setActiveView(v);
    if (typeof window !== "undefined") {
      window.location.hash = `#/${v}`;
    }
  };

  const currentReport = useMemo(() => {
    if (liveReport) return liveReport;
    const doc = getShowcaseCase(selectedShowcaseId) ?? getShowcaseCase("R04");
    return doc ? showcaseToSanitizedReport(doc) : null;
  }, [liveReport, selectedShowcaseId]);

  return (
    <div className="wb-shell">
      <Sidebar activeView={activeView} onSelect={navigate} />
      <div className="wb-main">
        <TopBar activeView={activeView} />
        <main className="wb-canvas">
          {activeView === "diagnose" && (
            <DiagnoseView
              activeReport={liveReport}
              onSelectReport={(r) => setLiveReport(r)}
              selectedShowcaseId={selectedShowcaseId}
              onSelectShowcase={(id) => {
                setLiveReport(null);
                setSelectedShowcaseId(id);
              }}
            />
          )}
          {activeView === "leads" && <LeadsView />}
          {activeView === "competitors" && <CompetitorsView currentReport={currentReport} />}
          {activeView === "monitoring" && <MonitoringView />}
          {activeView === "agent" && <AgentView />}
          {activeView === "activity" && (
            <ActivityView
              onOpenReport={(report) => {
                setLiveReport(report);
                navigate("diagnose");
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export function App() {
  return (
    <I18nProvider>
      <ConnectionProvider>
        <WorkbenchShell />
      </ConnectionProvider>
    </I18nProvider>
  );
}
