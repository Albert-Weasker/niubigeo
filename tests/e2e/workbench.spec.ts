import { expect, test } from "@playwright/test";

test.describe("NiubiGEO Zero-Backend Static Workbench", () => {
  test("renders 19 showcase cases without API key, opens raw evidence drawer, switches themes & 3 locales", async ({ page }) => {
    await page.goto("/");

    // Default PostHog showcase loaded with zero API key
    await expect(page.getByTestId("oss-workbench-badge")).toBeVisible();
    await expect(page.getByTestId("cloud-platform-link")).toBeVisible();
    await expect(page.getByTestId("showcase-banner")).toBeVisible();
    await expect(page.getByTestId("showcase-strip").locator("button")).toHaveCount(19);
    await expect(page.getByText("posthog.com", { exact: true })).toBeVisible();

    // Auto-detects domain vs GitHub repo badge in diagnose input
    const targetInput = page.getByTestId("diagnose-target-input");
    await targetInput.fill("Albert-Weasker/niubigeo");
    await expect(page.getByTestId("target-kind-badge")).toBeVisible();
    await targetInput.fill("acme.com");
    await expect(page.getByTestId("target-kind-badge")).toBeVisible();

    // Click an evidence row -> opens raw AI answer drawer
    await page.getByTestId("evidence-row-0").click();
    await expect(page.getByTestId("evidence-drawer")).toBeVisible();
    await page.getByTestId("evidence-drawer").getByRole("button").first().click();
    await expect(page.getByTestId("evidence-drawer")).toBeHidden();

    // Switch showcase case to Notion (R08)
    await page.getByTestId("showcase-R08").click();
    await expect(page.getByText("notion.so", { exact: true })).toBeVisible();

    // Switch across trilingual locales: zh-CN -> pt-BR -> en
    await page.getByTestId("locale-zh-CN").click();
    await expect(page.getByTestId("nav-competitors")).toHaveText("竞品与信源缺口");
    await page.getByTestId("locale-pt-BR").click();
    await expect(page.getByTestId("nav-competitors")).toHaveText("Concorrentes e Lacunas");
    await page.getByTestId("locale-en").click();
    await expect(page.getByTestId("nav-competitors")).toHaveText("Competitors & Gaps");

    // Switch Light -> Dark theme
    await page.getByTestId("theme-dark").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByTestId("theme-light").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    // Navigate all 5 views cleanly
    await page.getByTestId("nav-competitors").click();
    await expect(page.getByText("niubigeo.ai/pricing")).toBeVisible();
    await page.getByTestId("nav-monitoring").click();
    await page.getByTestId("nav-agent").click();
    await page.getByTestId("nav-activity").click();
    await expect(page.getByTestId("tab-usage")).toBeVisible();
    await expect(page.getByTestId("tab-history")).toBeVisible();
    await expect(page.getByTestId("tab-webhooks")).toBeVisible();
  });

  test("connects to mocked api.niubigeo.ai with Bearer auth and renders 5-card dual-track Activity dashboard", async ({ page }) => {
    const nowIso = new Date().toISOString();

    await page.route("**/v1/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          workspace: { id: "ws_1", name: "Acme Lab", plan: "pro" },
          usage_tier: 2,
          credits: { wallet: "developer_api", balance: 1240, held: 0, available: 1240, expiring_soon: 0 },
          api_key: {
            id: "k_1",
            key_id: "key_demo",
            prefix: "ngk_live",
            last4: "9876",
            environment: "live",
            name: "CI Key",
            scopes: ["account:read", "runs:read", "agent:read"],
            role_ceiling: "admin",
            effective_role: "admin",
          },
          limits: { usage_tier: 2, requests_per_minute: 300, max_concurrent_runs: 5 },
        }),
      });
    });

    await page.route("**/v1/platforms", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ platforms: [{ id: "chatgpt", label: "ChatGPT" }, { id: "perplexity", label: "Perplexity" }] }),
      });
    });

    await page.route("**/v1/usage/analytics*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          period: "monthly",
          track: "all",
          overview: {
            api_spend: { credits: 320, prev_credits: 200, delta_pct: 60, sparkline: [10, 25, 40, 30, 55, 80, 80] },
            agent_spend: { credits: 145, prev_credits: 100, delta_pct: 45, sparkline: [0, 15, 20, 30, 25, 25, 30] },
            requests: { total: 84, api_requests: 78, agent_runs: 6, success_rate: 98.8, prev_total: 60, delta_pct: 40, sparkline: [8, 12, 14, 10, 15, 12, 13] },
            cache_hit_rate: { rate: 42.5, hits: 17, eligible: 40, prev_rate: 30, delta_pct: 41.7, sparkline: [20, 35, 40, 45, 42, 44, 42.5] },
            avg_cost: { api_avg_credits: 4.1, agent_avg_credits: 24.2, prev_api_avg: 4.0, prev_agent_avg: 25.0, api_delta_pct: 2.5, agent_delta_pct: -3.2, sparkline_api: [4, 4.2, 4.1], sparkline_agent: [25, 24] },
          },
          timeseries: [
            { bucket: "2026-12-15", label: "12-15", api_credits: 40, agent_credits: 25, total_credits: 65, api_requests: 12, agent_runs: 1 },
            { bucket: "2026-12-16", label: "12-16", api_credits: 55, agent_credits: 30, total_credits: 85, api_requests: 14, agent_runs: 1 },
            { bucket: "2026-12-17", label: "12-17", api_credits: 70, agent_credits: 20, total_credits: 90, api_requests: 16, agent_runs: 1 },
          ],
        }),
      });
    });

    await page.route("**/v1/usage/logs*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          logs: [{ request_id: "req_1", method: "POST", route: "/v1/probes", status_code: 202, credits_settled: 12, latency_ms: 142, created_at: nowIso }],
        }),
      });
    });

    await page.route("**/v1/agent/runs*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          runs: [{ agent_run_id: "ar_demo_0001", goal: "Audit citation gaps", status: "completed", steps_completed: 4, credits_charged: 24, created_at: nowIso }],
        }),
      });
    });

    await page.route("**/v1/usage/ledger*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ledger: [{ id: "led_1", kind: "charge", stage: "probe", delta: -12, balance_after: 1240, created_at: nowIso }],
          count: 1,
        }),
      });
    });

    await page.goto("/");
    await page.getByTestId("api-key-pill").click();
    await page.getByTestId("input-api-key").fill("ngk_live_demo_12345678909876");
    await page.getByTestId("btn-connect-key").click();

    await expect(page.getByTestId("api-key-pill")).toContainText("1,240");

    await page.getByTestId("nav-activity").click();
    await page.getByTestId("tab-usage").click();
    await expect(page.getByText("320")).toBeVisible();
    await expect(page.getByText("145")).toBeVisible();
    await expect(page.getByText("/v1/probes")).toBeVisible();
    await expect(page.getByText("Audit citation gaps")).toBeVisible();
  });
});
