import { Activity, Bot, Compass, Radar, Swords, Target, Monitor, Moon, Sun } from "lucide-react";
import { useI18n, type Locale } from "../locales/index.js";
import { useConnection, type ThemePreference } from "../store/connection.js";

export type ViewId = "diagnose" | "leads" | "competitors" | "monitoring" | "agent" | "activity";

const NAV_ITEMS: Array<{
  id: ViewId;
  labelKey: "nav.diagnose" | "nav.leads" | "nav.competitors" | "nav.monitoring" | "nav.agent" | "nav.activity";
  Icon: typeof Compass;
}> = [
  { id: "diagnose", labelKey: "nav.diagnose", Icon: Compass },
  { id: "leads", labelKey: "nav.leads", Icon: Target },
  { id: "competitors", labelKey: "nav.competitors", Icon: Swords },
  { id: "monitoring", labelKey: "nav.monitoring", Icon: Radar },
  { id: "agent", labelKey: "nav.agent", Icon: Bot },
  { id: "activity", labelKey: "nav.activity", Icon: Activity },
];

const LOCALES: Array<{ id: Locale; label: string }> = [
  { id: "en", label: "EN" },
  { id: "zh-CN", label: "中" },
  { id: "pt-BR", label: "PT" },
];

export function Sidebar({ activeView, onSelect }: { activeView: ViewId; onSelect: (v: ViewId) => void }) {
  const { t, locale, setLocale } = useI18n();
  const { themePref, setThemePref } = useConnection();

  const themes: Array<{ id: ThemePreference; Icon: typeof Sun; title: string }> = [
    { id: "light", Icon: Sun, title: "Light" },
    { id: "dark", Icon: Moon, title: "Dark" },
    { id: "system", Icon: Monitor, title: "System" },
  ];

  return (
    <aside className="wb-sidebar" aria-label="Navigation">
      <div className="wb-brand">
        <img src="./niubigeo-mark.svg" alt="NiubiGEO" className="wb-brand-logo" />
        <span className="wb-brand-title">NiubiGEO</span>
        <span className="wb-brand-ver">v1.1</span>
      </div>

      <nav className="wb-nav">
        {NAV_ITEMS.map(({ id, labelKey, Icon }) => (
          <button
            key={id}
            type="button"
            data-testid={`nav-${id}`}
            className={`wb-nav-btn${activeView === id ? " is-active" : ""}`}
            onClick={() => onSelect(id)}
          >
            <Icon size={15} strokeWidth={1.75} />
            <span>{t(labelKey)}</span>
          </button>
        ))}
      </nav>

      <div className="wb-sidebar-foot">
        <div className="wb-foot-row">
          <div className="wb-seg" role="group" aria-label="Language">
            {LOCALES.map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`locale-${item.id}`}
                className={`wb-seg-btn${locale === item.id ? " is-active" : ""}`}
                onClick={() => setLocale(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="wb-seg" role="group" aria-label="Theme">
            {themes.map(({ id, Icon, title }) => (
              <button
                key={id}
                type="button"
                title={title}
                aria-label={title}
                data-testid={`theme-${id}`}
                className={`wb-seg-btn${themePref === id ? " is-active" : ""}`}
                onClick={() => setThemePref(id)}
              >
                <Icon size={13} />
              </button>
            ))}
          </div>
        </div>

        <div className="wb-foot-links">
          <a href="https://niubigeo.ai/platform/docs?utm_source=github&utm_medium=workbench_sidebar" target="_blank" rel="noopener noreferrer">
            API Docs
          </a>
          <span>·</span>
          <a href="https://github.com/Albert-Weasker/niubigeo" target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <span>·</span>
          <a href="https://niubigeo.ai?utm_source=github&utm_medium=workbench_sidebar" target="_blank" rel="noopener noreferrer">
            niubigeo.ai
          </a>
        </div>
      </div>
    </aside>
  );
}
