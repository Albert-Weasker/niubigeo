import { PassThrough } from "node:stream";
import { createServer } from "node:http";
import { describe, expect, it } from "vitest";
import { MCP_TOOLS, handleJsonRpcMessage, startStdioMcpServer } from "../../src/mcp/server.js";

describe("NiubiGEO Official MCP Server", () => {
  it("handles initialize, tools/list, resources, prompts, and zero-key benchmark tool", async () => {
    const init = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-03-26", clientInfo: { name: "test", version: "1.0.0" } },
    });
    expect(init?.error).toBeUndefined();
    const initResult = init?.result as Record<string, unknown>;
    expect(initResult.protocolVersion).toBe("2025-03-26");
    expect((initResult.serverInfo as Record<string, unknown>).name).toBe("niubigeo");

    const listed = await handleJsonRpcMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    const tools = (listed?.result as { tools: typeof MCP_TOOLS }).tools;
    expect(tools).toHaveLength(11);
    expect(tools.map((t) => t.name)).toContain("niubigeo_diagnose_visibility");
    expect(tools.map((t) => t.name)).toContain("niubigeo_discover_customers");
    expect(tools.map((t) => t.name)).toContain("niubigeo_get_benchmark_case");

    // Zero-key tool call must succeed without NIUBIGEO_API_KEY
    const prevKey = process.env.NIUBIGEO_API_KEY;
    delete process.env.NIUBIGEO_API_KEY;
    try {
      const bench = await handleJsonRpcMessage({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "niubigeo_get_benchmark_case", arguments: { query: "posthog" } },
      });
      const benchRes = bench?.result as { isError: boolean; content: Array<{ text: string }> };
      expect(benchRes.isError).toBe(false);
      const parsed = JSON.parse(benchRes.content[0]?.text || "{}");
      expect(parsed.matched).toBe(1);
      expect(parsed.cases[0].domain).toBe("posthog.com");
    } finally {
      if (prevKey) process.env.NIUBIGEO_API_KEY = prevKey;
    }

    const resources = await handleJsonRpcMessage({ jsonrpc: "2.0", id: 4, method: "resources/list" });
    expect(((resources?.result as { resources: unknown[] }).resources || []).length).toBeGreaterThanOrEqual(2);

    const readRes = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 5,
      method: "resources/read",
      params: { uri: "niubigeo://docs/quickstart" },
    });
    expect(JSON.stringify(readRes?.result)).toContain("https://niubigeo.ai");

    const prompts = await handleJsonRpcMessage({ jsonrpc: "2.0", id: 6, method: "prompts/list" });
    expect(((prompts?.result as { prompts: unknown[] }).prompts || []).length).toBe(2);

    const promptGet = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 7,
      method: "prompts/get",
      params: { name: "audit-brand-geo", arguments: { target: "posthog.com" } },
    });
    expect(JSON.stringify(promptGet?.result)).toContain("posthog.com");
  });

  it("executes authenticated tools against a mock gateway and streams stdio JSON-RPC over child process", async () => {
    const server = createServer((req, res) => {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      if (req.headers.authorization !== "Bearer ngk_live_mcp_test") {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: { code: "unauthorized", message: "Invalid key" } }));
        return;
      }
      if (req.method === "GET" && url.pathname === "/v1/me") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ credits: { available: 990, used: 10 }, plan: "pro" }));
        return;
      }
      if (req.method === "GET" && url.pathname === "/v1/usage") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ credits_used: 10 }));
        return;
      }
      if (req.method === "POST" && url.pathname === "/v1/leads/discover") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ order_id: "lf_mcp_1", status: "PREVIEW", matched_pool_estimate: 36 }));
        return;
      }
      if (req.method === "POST" && url.pathname === "/v1/agent/runs") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ agent_run_id: "ag_mcp_1", status: "running" }));
        return;
      }
      if (req.method === "GET" && url.pathname === "/v1/agent/runs/ag_mcp_1/events") {
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        res.end('event: completed\ndata: {"status":"completed","summary":"All clear"}\n\n');
        return;
      }
      if (req.method === "GET" && url.pathname === "/v1/agent/runs/ag_mcp_1") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ agent_run_id: "ag_mcp_1", status: "completed", credits_used: 4, summary: "All clear" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    });

    await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    const apiBaseUrl = `http://127.0.0.1:${port}`;

    try {
      const acct = await handleJsonRpcMessage(
        { jsonrpc: "2.0", id: 10, method: "tools/call", params: { name: "niubigeo_get_account", arguments: {} } },
        { apiKey: "ngk_live_mcp_test", apiBaseUrl }
      );
      const acctText = ((acct?.result as { content: Array<{ text: string }> }).content[0] || {}).text || "";
      expect(JSON.parse(acctText).me.credits.available).toBe(990);

      const leads = await handleJsonRpcMessage(
        {
          jsonrpc: "2.0",
          id: 11,
          method: "tools/call",
          params: { name: "niubigeo_discover_customers", arguments: { query: "posthog.com" } },
        },
        { apiKey: "ngk_live_mcp_test", apiBaseUrl }
      );
      const leadsText = ((leads?.result as { content: Array<{ text: string }> }).content[0] || {}).text || "";
      expect(JSON.parse(leadsText).order_id).toBe("lf_mcp_1");

      const agent = await handleJsonRpcMessage(
        {
          jsonrpc: "2.0",
          id: 12,
          method: "tools/call",
          params: { name: "niubigeo_run_geo_agent", arguments: { goal: "Check posthog.com", max_credits: 10 } },
        },
        { apiKey: "ngk_live_mcp_test", apiBaseUrl }
      );
      const agentText = ((agent?.result as { content: Array<{ text: string }> }).content[0] || {}).text || "";
      expect(JSON.parse(agentText).status).toBe("completed");
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  it("streams newline-delimited JSON-RPC over stdio with zero API key", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const lines: string[] = [];
    output.setEncoding("utf8");
    output.on("data", (chunk: string) => {
      for (const l of chunk.split("\n")) {
        if (l.trim()) lines.push(l.trim());
      }
    });

    const prevKey = process.env.NIUBIGEO_API_KEY;
    delete process.env.NIUBIGEO_API_KEY;
    try {
      const serverPromise = startStdioMcpServer({ input, output });
      input.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } }) + "\n");
      input.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
      input.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }) + "\n");
      input.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: { name: "niubigeo_get_benchmark_case", arguments: { query: "vercel" } },
        }) + "\n"
      );
      input.end();
      await serverPromise;
    } finally {
      if (prevKey) process.env.NIUBIGEO_API_KEY = prevKey;
    }

    expect(lines).toHaveLength(3);
    const resp1 = JSON.parse(lines[0]!);
    const resp2 = JSON.parse(lines[1]!);
    const resp3 = JSON.parse(lines[2]!);
    expect(resp1.result.serverInfo.name).toBe("niubigeo");
    expect(resp2.result.tools).toHaveLength(11);
    expect(resp3.result.isError).toBe(false);
    expect(resp3.result.content[0].text).toContain("vercel.com");
  });
});
