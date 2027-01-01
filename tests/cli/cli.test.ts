import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it } from "vitest";
import { parseArgs, flagBool, flagList, flagStr } from "../../src/cli/io.js";
import { clearCliConfig, loadCliConfig, resolveRuntimeAuth, saveCliConfig } from "../../src/cli/config.js";
import { startStaticWorkbenchServer } from "../../src/cli/static-server.js";
import { runCli } from "../../src/cli/index.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "niubigeo-cli-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  delete process.env.NIUBIGEO_CONFIG_PATH;
  delete process.env.NIUBIGEO_API_KEY;
  delete process.env.NIUBIGEO_API_URL;
  while (tempDirs.length > 0) {
    const d = tempDirs.pop()!;
    rmSync(d, { recursive: true, force: true });
  }
});

describe("CLI argument parser", () => {
  it("parses positional args, flags, short aliases, and repeated comma lists", () => {
    const parsed = parseArgs([
      "diagnose",
      "acme.com",
      "-k",
      "ngk_live_abc",
      "--models=chatgpt,perplexity",
      "--models",
      "claude",
      "--json",
      "-o",
      "out.html",
    ]);
    expect(parsed.positionals).toEqual(["diagnose", "acme.com"]);
    expect(flagStr(parsed.flags, "key")).toBe("ngk_live_abc");
    expect(flagStr(parsed.flags, "out")).toBe("out.html");
    expect(flagBool(parsed.flags, "json")).toBe(true);
    expect(flagList(parsed.flags, "models")).toEqual(["chatgpt", "perplexity", "claude"]);
  });
});

describe("CLI config permissions & precedence", () => {
  it("saves config with 0600 permissions and respects flag > env > config", () => {
    const dir = makeTempDir();
    const cfgPath = join(dir, "config.json");
    process.env.NIUBIGEO_CONFIG_PATH = cfgPath;

    saveCliConfig({ apiKey: "ngk_live_from_file", apiUrl: "https://api.niubigeo.ai" });
    const mode = statSync(cfgPath).mode & 0o777;
    expect(mode).toBe(0o600);
    expect(loadCliConfig().apiKey).toBe("ngk_live_from_file");

    expect(resolveRuntimeAuth({}).keySource).toBe("config");
    process.env.NIUBIGEO_API_KEY = "ngk_live_from_env";
    expect(resolveRuntimeAuth({}).apiKey).toBe("ngk_live_from_env");
    expect(resolveRuntimeAuth({ key: "ngk_live_from_flag" }).apiKey).toBe("ngk_live_from_flag");

    expect(clearCliConfig()).toBe(true);
    expect(loadCliConfig().apiKey).toBeUndefined();
  });
});

describe("Static workbench server", () => {
  it("serves index.html and falls back cleanly for SPA routes without directory traversal", async () => {
    const dir = makeTempDir();
    writeFileSync(join(dir, "index.html"), "<!doctype html><h1>NiubiGEO Static</h1>");
    writeFileSync(join(dir, "app.js"), "console.log('ok');");

    const handle = await startStaticWorkbenchServer({ staticDir: dir, port: 0 });
    try {
      const rootRes = await fetch(handle.url);
      expect(rootRes.status).toBe(200);
      expect(await rootRes.text()).toContain("NiubiGEO Static");

      const jsRes = await fetch(`${handle.url}/app.js`);
      expect(jsRes.headers.get("content-type")).toContain("javascript");

      const fallbackRes = await fetch(`${handle.url}/nonexistent-route`);
      expect(fallbackRes.status).toBe(200);
      expect(await fallbackRes.text()).toContain("NiubiGEO Static");

      const postRes = await fetch(handle.url, { method: "POST" });
      expect(postRes.status).toBe(405);
    } finally {
      await handle.close();
    }
  });

  it("serves in-memory gzipped embedded assets with zero filesystem dependency", async () => {
    const handle = await startStaticWorkbenchServer({
      embeddedAssets: {
        "index.html": {
          contentType: "text/html; charset=utf-8",
          gzipBase64: gzipSync(Buffer.from("<!doctype html><h1>Embedded Workbench</h1>")).toString("base64"),
        },
        "assets/app.js": {
          contentType: "application/javascript; charset=utf-8",
          gzipBase64: gzipSync(Buffer.from("export const ok = true;")).toString("base64"),
        },
      },
      port: 0,
    });
    try {
      const rootRes = await fetch(handle.url);
      expect(rootRes.status).toBe(200);
      expect(await rootRes.text()).toContain("Embedded Workbench");

      const jsRes = await fetch(`${handle.url}/assets/app.js`);
      expect(jsRes.status).toBe(200);
      expect(jsRes.headers.get("content-type")).toContain("javascript");
      expect(await jsRes.text()).toContain("ok = true");

      const spaRes = await fetch(`${handle.url}/some/client/route`);
      expect(spaRes.status).toBe(200);
      expect(await spaRes.text()).toContain("Embedded Workbench");
    } finally {
      await handle.close();
    }
  });
});

describe("CLI ci check & usage against mock gateway", () => {
  it("returns exit code 0 when above --fail-under and 2 when below", async () => {
    const server = createServer((req, res) => {
      if (req.url?.startsWith("/v1/runs/run_pass/report")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            brand_name: "Acme",
            brand_domain: "acme.com",
            intelligence: { executive_summary: { kpis: { recommendation_rate: 62.5, mention_rate: 80 } } },
          })
        );
        return;
      }
      if (req.url?.startsWith("/v1/runs/run_fail/report")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            brand_name: "Acme",
            brand_domain: "acme.com",
            intelligence: { executive_summary: { kpis: { recommendation_rate: 18.0, mention_rate: 25 } } },
          })
        );
        return;
      }
      if (req.url?.startsWith("/v1/runs/run_no_rec/report")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            brand_name: "Acme",
            brand_domain: "acme.com",
            intelligence: { executive_summary: { kpis: { mention_rate: 80 } } },
          })
        );
        return;
      }
      if (req.url?.startsWith("/v1/runs/run_empty/report")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            brand_name: "Acme",
            brand_domain: "acme.com",
            intelligence: { executive_summary: { kpis: {} } },
          })
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;

    try {
      const passCode = await runCli([
        "ci",
        "check",
        "--run",
        "run_pass",
        "--fail-under",
        "40",
        "--key",
        "ngk_live_mock",
        "--api-url",
        `http://127.0.0.1:${port}`,
        "--json",
      ]);
      expect(passCode).toBe(0);

      const failCode = await runCli([
        "ci",
        "check",
        "--run",
        "run_fail",
        "--fail-under",
        "40",
        "--key",
        "ngk_live_mock",
        "--api-url",
        `http://127.0.0.1:${port}`,
        "--json",
      ]);
      expect(failCode).toBe(2);

      // Missing recommendation_rate must fail evaluation (exit 1) rather than
      // silently passing on mention_rate or masquerading as a threshold drop (exit 2).
      const missingRecCode = await runCli([
        "ci",
        "check",
        "--run",
        "run_no_rec",
        "--metric",
        "recommendation",
        "--fail-under",
        "40",
        "--key",
        "ngk_live_mock",
        "--api-url",
        `http://127.0.0.1:${port}`,
        "--json",
      ]);
      expect(missingRecCode).toBe(1);

      const emptyCode = await runCli([
        "ci",
        "check",
        "--run",
        "run_empty",
        "--metric",
        "recommendation",
        "--fail-under",
        "40",
        "--key",
        "ngk_live_mock",
        "--api-url",
        `http://127.0.0.1:${port}`,
        "--json",
      ]);
      expect(emptyCode).toBe(1);
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  it("executes niubigeo leads find, unlock --out, pool, drafts, campaigns & channels against mock gateway", async () => {
    const dir = makeTempDir();
    const outXlsx = join(dir, "leads-out.xlsx");
    const server = createServer((req, res) => {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      if (req.method === "POST" && url.pathname === "/v1/leads/discover") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            order_id: "lf_cli_1",
            status: "PREVIEW",
            brand_domain: "posthog.com",
            tier: "standard",
            unit_credits: 5,
            requested_count: 25,
            matched_pool_estimate: 12,
            valid_delivered_count: 0,
            credits_charged: 0,
            credits_refunded: 0,
            tiers: [{ id: "standard", credits_per_lead: 5, name: "Standard Leads", summary: "Verified" }],
            items: [
              {
                slot: 1,
                locked: true,
                company_profile: "DevTools SaaS",
                masked_domain: "n•••••.io",
                masked_contact: "g••••@n•••••.io",
                country_code: "US",
                country_label: "United States",
                industry: "Developer Tools",
                potential_demand: "Analytics",
                source_platform: "company_site",
                verification_label: "Live MX",
                match_reason: "PLG funnel",
              },
            ],
          })
        );
        return;
      }
      if (req.method === "POST" && url.pathname === "/v1/leads/orders/lf_cli_1/unlock") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            order_id: "lf_cli_1",
            status: "SETTLED",
            tier: "standard",
            unit_credits: 5,
            requested_count: 10,
            matched_pool_estimate: 12,
            valid_delivered_count: 10,
            credits_charged: 50,
            credits_refunded: 0,
            tiers: [],
            items: [
              {
                slot: 1,
                locked: false,
                company_name: "Northstar Telemetry",
                website_host: "northstar.example",
                website_url: "https://northstar.example",
                country_code: "US",
                country_label: "United States",
                industry: "Developer Tools",
                potential_demand: "Analytics",
                public_contact: "growth@northstar.example",
                source_platform: "company_site",
                verification_label: "Verified",
                match_reason: "PLG funnel",
              },
            ],
          })
        );
        return;
      }
      if (req.method === "GET" && url.pathname === "/v1/leads/orders/lf_cli_1/export") {
        res.writeHead(200, {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="leads-lf_cli_1.xlsx"',
        });
        res.end(Buffer.from("PK\x03\x04MOCKXLSX"));
        return;
      }
      if (req.method === "GET" && url.pathname === "/v1/leads/pool") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            plan_tier: "pro",
            outreach_eligible: true,
            credits_balance: 500,
            pricing: { managed_credits: 5, custom_domain_credits: 2, daily_cap: 100, used_today: 0 },
            filters: { countries: ["US"], industries: ["Developer Tools"] },
            total_unlocked: 1,
            leads: [
              {
                id: 101,
                order_id: "lf_cli_1",
                company_name: "Northstar Telemetry",
                website_url: "https://northstar.example",
                website_host: "northstar.example",
                country_code: "US",
                industry: "Developer Tools",
                match_reason: "PLG funnel",
                public_contact: "growth@northstar.example",
                has_valid_email: true,
                outreach_status: "not_contacted",
                unlocked_at: "2026-12-26T00:00:00Z",
              },
            ],
          })
        );
        return;
      }
      if (req.method === "POST" && url.pathname === "/v1/leads/drafts/generate") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            drafts: [
              {
                lead_item_id: 101,
                recipient_email: "growth@northstar.example",
                company_name: "Northstar Telemetry",
                subject: "Feature flags + analytics",
                body_text: "Hi team, sharing a quick benchmark.",
              },
            ],
          })
        );
        return;
      }
      if (req.method === "GET" && url.pathname === "/v1/leads/campaigns") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            summary: { drafting: 0, ready_for_review: 1, queued: 0, sent: 0, delivered: 0, opened_or_replied: 0, bounced_refunded: 0, credits_refunded: 0 },
            campaigns: [],
          })
        );
        return;
      }
      if (req.method === "GET" && url.pathname === "/v1/leads/channels") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            plan_tier: "pro",
            outreach_eligible: true,
            managed_channel: { unit_credits: 5, daily_cap: 40, used_today: 0, paused: false, reply_identities: [] },
            custom_channel: { unit_credits: 2, domains: [] },
          })
        );
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    });

    await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    const baseFlags = ["--key", "ngk_live_mock", "--api-url", `http://127.0.0.1:${port}`, "--json"];

    try {
      expect(await runCli(["customers", "find", "posthog.com", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "unlock", "lf_cli_1", "--tier", "standard", "--count", "10", "--out", outXlsx, ...baseFlags])).toBe(0);
      expect(readFileSync(outXlsx, "utf8")).toContain("MOCKXLSX");

      expect(await runCli(["leads", "pool", "--country", "US", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "drafts", "--ids", "101", "--pitch", "Analytics", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "campaigns", "list", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "campaigns", "order", "--ids", "101", "--pitch", "Analytics", "--mode", "review_first", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "campaigns", "edit-job", "cmp_1", "job_1", "--subject", "Subj", "--body", "Body text content", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "campaigns", "exclude-job", "cmp_1", "job_1", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "campaigns", "launch", "cmp_1", "--fast", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "campaigns", "cancel", "cmp_1", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "channels", "list", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "channels", "request-otp", "sales@acme.com", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "channels", "confirm-otp", "sales@acme.com", "123456", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "channels", "bind-domain", "outreach.acme.com", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "channels", "verify-domain", "dom_1", ...baseFlags])).toBe(0);
      expect(await runCli(["leads", "channels", "delete-domain", "dom_1", ...baseFlags])).toBe(0);
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  it("neutralizes formula prefixes in niubigeo leads pool --csv output", async () => {
    const server = createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          plan_tier: "pro",
          outreach_eligible: true,
          credits_balance: 500,
          pricing: { managed_credits: 5, custom_domain_credits: 2, daily_cap: 100, used_today: 0 },
          filters: { countries: ["US"], industries: ["SaaS"] },
          total_unlocked: 1,
          leads: [
            {
              id: 202,
              order_id: "lf_csv_1",
              company_name: '=CMD|" /C calc"!A0',
              website_url: "https://acme.example",
              website_host: "acme.example",
              country_code: "US",
              industry: "+DevTools, AI",
              match_reason: "-high fit",
              public_contact: "@sales@acme.example",
              decision_maker: "  =1+1",
              has_valid_email: true,
              outreach_status: "not_contacted",
              unlocked_at: "2026-12-28T00:00:00Z",
            },
          ],
        })
      );
    });

    await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;

    let stdout = "";
    const origWrite = process.stdout.write.bind(process.stdout);
    process.stdout.write = ((chunk: unknown) => {
      stdout += String(chunk);
      return true;
    }) as typeof process.stdout.write;

    try {
      const code = await runCli([
        "leads",
        "pool",
        "--csv",
        "--key",
        "ngk_live_mock",
        "--api-url",
        `http://127.0.0.1:${port}`,
      ]);
      expect(code).toBe(0);
    } finally {
      process.stdout.write = origWrite;
      await new Promise<void>((r) => server.close(() => r()));
    }

    const lines = stdout.trim().split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"\'=CMD|"" /C calc""!A0"');
    expect(lines[1]).toContain('"\'+DevTools, AI"');
    expect(lines[1]).toContain("'@sales@acme.example");
    expect(lines[1]).toContain("'  =1+1");
  });
});
