import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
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
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });
});
