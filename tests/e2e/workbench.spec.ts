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
    await expect(page.getByTestId("nav-leads")).toHaveText("找客户");
    await expect(page.getByTestId("nav-competitors")).toHaveText("竞品与信源缺口");
    await page.getByTestId("locale-pt-BR").click();
    await expect(page.getByTestId("nav-leads")).toHaveText("Encontrar Clientes");
    await expect(page.getByTestId("nav-competitors")).toHaveText("Concorrentes e Lacunas");
    await page.getByTestId("locale-en").click();
    await expect(page.getByTestId("nav-leads")).toHaveText("Find Customers");
    await expect(page.getByTestId("nav-competitors")).toHaveText("Competitors & Gaps");

    // Switch Light -> Dark theme
    await page.getByTestId("theme-dark").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByTestId("theme-light").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    // Navigate all 6 views cleanly including Find Customers showcase
    await page.getByTestId("nav-leads").click();
    await expect(page.getByTestId("leads-showcase-banner")).toBeVisible();
    await expect(page.getByTestId("lead-finder-card")).toBeVisible();
    await page.getByTestId("leads-tier-high").click();
    await expect(page.getByTestId("leads-credit-est")).toContainText("15");
    await page.getByTestId("leads-tab-campaigns").click();
    await page.getByTestId("campaign-review-btn-cmp_showcase_01").click();
    await expect(page.getByTestId("campaign-review-studio")).toBeVisible();
    await page.getByTestId("leads-tab-channels").click();
    await expect(page.getByText("outreach.acme.example").first()).toBeVisible();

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

  test("runs full connected Find Your Customers & 1v1 Outreach workflow via mocked /v1/leads/*", async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.route("**/v1/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          workspace: { id: "ws_1", name: "Acme Lab", plan: "pro" },
          usage_tier: 2,
          credits: { wallet: "developer_api", balance: 800, held: 0, available: 800, expiring_soon: 0 },
          api_key: {
            id: "k_1",
            key_id: "key_leads",
            prefix: "ngk_live",
            last4: "4321",
            environment: "live",
            name: "Leads Key",
            scopes: ["account:read", "leads:read", "leads:write"],
            role_ceiling: "admin",
            effective_role: "admin",
          },
          limits: { usage_tier: 2, requests_per_minute: 300, max_concurrent_runs: 5 },
        }),
      });
    });

    await page.route("**/v1/platforms", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ platforms: [] }) });
    });

    let unlocked = false;
    let launched = false;
    let otpVerified = false;
    let domainBound = false;

    await page.route("**/v1/leads/overview*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          pool: {
            plan_tier: "pro",
            outreach_eligible: true,
            credits_balance: unlocked ? 750 : 800,
            pricing: { managed_credits: 5, custom_domain_credits: 2, daily_cap: 120, used_today: 0 },
            filters: { countries: ["US"], industries: ["Developer Tools"] },
            total_unlocked: 1,
            leads: [
              {
                id: 501,
                order_id: "lf_live_1",
                company_name: "Orbital Metrics",
                website_url: "https://orbitalmetrics.example",
                website_host: "orbitalmetrics.example",
                country_code: "US",
                industry: "Developer Tools",
                match_reason: "Active PLG signup funnel",
                public_contact: "team@orbitalmetrics.example",
                has_valid_email: true,
                decision_maker: "Sam Lee · CTO",
                outreach_status: launched ? "queued" : "not_contacted",
                unlocked_at: "2026-12-26T00:00:00Z",
              },
            ],
          },
          campaigns: {
            summary: { drafting: 0, ready_for_review: launched ? 0 : 1, queued: launched ? 1 : 0, sent: 0, delivered: 0, opened_or_replied: 0, bounced_refunded: 0, credits_refunded: 0 },
            campaigns: [
              {
                id: "cmp_live_1",
                name: "PLG Wave 1",
                channel_type: "managed",
                reply_to_email: "sales@acme.example",
                sender_name: "Alex",
                unit_credits: 5,
                total_recipients: 1,
                queued_count: launched ? 1 : 0,
                delivered_count: 0,
                opened_count: 0,
                bounced_count: 0,
                credits_charged: 5,
                credits_refunded: 0,
                status: launched ? "queued" : "ready_for_review",
                created_at: "2026-12-26T00:00:00Z",
                jobs: [
                  {
                    id: "job_live_1",
                    recipient_email: "team@orbitalmetrics.example",
                    recipient_company: "Orbital Metrics",
                    recipient_domain: "orbitalmetrics.example",
                    subject: "Analytics stack for Orbital Metrics",
                    body_text: "Hi Sam, noticed Orbital Metrics scaling PLG funnels.",
                    channel_type: "managed",
                    from_address: "brief@relay.example",
                    reply_to_email: "sales@acme.example",
                    unit_credits: 5,
                    credit_refunded: false,
                    status: launched ? "queued" : "ready_for_review",
                  },
                ],
              },
            ],
          },
          channels: {
            plan_tier: "pro",
            outreach_eligible: true,
            managed_channel: {
              unit_credits: 5,
              daily_cap: 40,
              used_today: 0,
              paused: false,
              reply_identities: otpVerified
                ? [{ id: "rid_1", email: "sales@acme.example", sender_name: "Alex", company_name: "Acme", verified: true }]
                : [],
            },
            custom_channel: {
              unit_credits: 2,
              domains: domainBound
                ? [
                    {
                      id: "dom_live_1",
                      domain: "mail.acme.example",
                      from_name: "Alex",
                      from_local_part: "hello",
                      status: "verified",
                      daily_limit: 120,
                      sent_today: 0,
                      created_at: "2026-12-26T00:00:00Z",
                      dns_records: [{ purpose: "SPF", type: "TXT", host: "send.mail.acme.example", value: "v=spf1 ~all", status: "verified" }],
                    },
                  ]
                : [],
            },
          },
        }),
      });
    });

    await page.route("**/v1/leads/discover", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          order_id: "lf_live_1",
          status: "PREVIEW",
          brand_domain: "posthog.com",
          icp: { target_country_labels: ["United States"], target_industry: "Developer Tools", excluded_competitors: ["Amplitude"] },
          tier: "standard",
          unit_credits: 5,
          requested_count: 10,
          matched_pool_estimate: 10,
          valid_delivered_count: 0,
          credits_charged: 0,
          credits_refunded: 0,
          tiers: [
            { id: "standard", credits_per_lead: 5, name: "Standard Leads", summary: "Website + email" },
            { id: "high", credits_per_lead: 15, name: "Decision-Maker Leads", summary: "Full depth" },
          ],
          items: [
            {
              slot: 1,
              locked: true,
              company_profile: "Observability SaaS",
              masked_domain: "o•••••.example",
              masked_contact: "t••••@o•••••.example",
              country_code: "US",
              country_label: "United States",
              industry: "Developer Tools",
              potential_demand: "Product analytics",
              source_platform: "company_site",
              verification_label: "Live MX + HTTP 200",
              match_reason: "Active PLG signup funnel",
            },
          ],
        }),
      });
    });

    await page.route("**/v1/leads/orders/lf_live_1/unlock", async (route) => {
      unlocked = true;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          order_id: "lf_live_1",
          status: "SETTLED",
          brand_domain: "posthog.com",
          tier: "standard",
          unit_credits: 5,
          requested_count: 10,
          matched_pool_estimate: 10,
          valid_delivered_count: 10,
          credits_charged: 50,
          credits_refunded: 0,
          tiers: [],
          items: [
            {
              slot: 1,
              locked: false,
              company_name: "Orbital Metrics",
              website_host: "orbitalmetrics.example",
              website_url: "https://orbitalmetrics.example",
              country_code: "US",
              country_label: "United States",
              industry: "Developer Tools",
              potential_demand: "Product analytics",
              public_contact: "team@orbitalmetrics.example",
              decision_maker: "Sam Lee · CTO",
              source_platform: "company_site",
              verification_label: "Verified",
              match_reason: "Active PLG signup funnel",
            },
          ],
        }),
      });
    });

    await page.route("**/v1/leads/drafts/generate", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          drafts: [
            {
              lead_item_id: 501,
              recipient_email: "team@orbitalmetrics.example",
              company_name: "Orbital Metrics",
              subject: "Quick note for Orbital Metrics",
              body_text: "Hi Sam, sharing a 2-minute analytics teardown.",
            },
          ],
        }),
      });
    });

    await page.route("**/v1/leads/campaigns", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    });
    await page.route("**/v1/leads/campaigns/cmp_live_1/jobs/job_live_1", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    });
    await page.route("**/v1/leads/campaigns/cmp_live_1/launch", async (route) => {
      launched = true;
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    });
    await page.route("**/v1/leads/reply-identities/request-otp", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    });
    await page.route("**/v1/leads/reply-identities/confirm-otp", async (route) => {
      otpVerified = true;
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    });
    await page.route("**/v1/leads/domains", async (route) => {
      domainBound = true;
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    });
    await page.route("**/v1/leads/domains/dom_live_1/verify", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
    });

    await page.goto("/");
    await page.getByTestId("api-key-pill").click();
    await page.getByTestId("input-api-key").fill("ngk_live_demo_leads_4321");
    await page.getByTestId("btn-connect-key").click();
    await expect(page.getByTestId("api-key-pill")).toContainText("800");

    // 1. Discover & Unlock
    await page.getByTestId("nav-leads").click();
    await page.getByTestId("leads-discover-input").fill("posthog.com");
    await page.getByTestId("leads-discover-submit").click();
    await expect(page.getByTestId("lead-finder-card")).toContainText("o•••••.example");
    await page.getByTestId("leads-unlock-btn").click();
    await expect(page.getByTestId("leads-export-xlsx")).toBeVisible();
    await expect(page.getByTestId("lead-finder-card")).toContainText("team@orbitalmetrics.example");

    // 2. Select pool lead -> Generate 1v1 Drafts -> Queue Campaign
    await page.getByTestId("lead-pool-row-501").locator('input[type="checkbox"]').check();
    await page.getByTestId("leads-gen-drafts-btn").click();
    await expect(page.getByTestId("leads-drafts-panel")).toBeVisible();
    await page.getByTestId("leads-queue-campaign-btn").click();

    // 3. Review Studio -> Save Edit -> Launch Campaign
    await expect(page.getByTestId("campaign-card-cmp_live_1")).toBeVisible();
    await page.getByTestId("campaign-review-btn-cmp_live_1").click();
    await page.getByTestId("review-edit-subject").fill("Updated analytics stack note");
    await page.getByTestId("review-save-draft-btn").click();
    await page.getByTestId("campaign-launch-btn-cmp_live_1").click();

    // 4. Sender Channels -> Request & Confirm OTP + Bind & Verify Custom Domain
    await page.getByTestId("leads-tab-channels").click();
    await page.getByTestId("channel-otp-email").fill("sales@acme.example");
    await page.getByTestId("channel-send-otp-btn").click();
    await page.getByTestId("channel-otp-code").fill("123456");
    await page.getByTestId("channel-confirm-otp-btn").click();
    await expect(page.getByText("sales@acme.example")).toBeVisible();

    await page.getByTestId("channel-domain-input").fill("mail.acme.example");
    await page.getByTestId("channel-bind-domain-btn").click();
    await expect(page.getByTestId("channel-domain-card-dom_live_1")).toBeVisible();
    await page.getByTestId("channel-verify-domain-dom_live_1").click();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
