#!/usr/bin/env node
import { startStdioMcpServer } from "../dist/mcp/server.js";

startStdioMcpServer().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`niubigeo-mcp error: ${message}\n`);
  process.exitCode = 1;
});
