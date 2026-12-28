import { flagStr, type ParsedArgs } from "../io.js";
import { startStdioMcpServer } from "../../mcp/server.js";

export async function handleMcpCommand(args: ParsedArgs): Promise<number> {
  await startStdioMcpServer({
    apiKey: flagStr(args.flags, "key", "k"),
    apiBaseUrl: flagStr(args.flags, "api-url"),
  });
  return 0;
}
