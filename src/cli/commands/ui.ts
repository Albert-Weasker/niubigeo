import { spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ansi, flagBool, flagNum, flagStr, type ParsedArgs } from "../io.js";
import { startStaticWorkbenchServer } from "../static-server.js";

function openBrowser(url: string): void {
  const cmd =
    process.platform === "darwin" ? "open" : process.platform === "win32" ? "cmd" : "xdg-open";
  const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  try {
    const child = spawn(cmd, args, { stdio: "ignore", detached: true });
    child.unref();
  } catch {
    // ignore if headless environment has no browser opener
  }
}

export async function handleUiCommand(args: ParsedArgs): Promise<number> {
  const port = flagNum(args.flags, "port") ?? 8787;
  const host = flagStr(args.flags, "host") || "127.0.0.1";
  const shouldOpen = !flagBool(args.flags, "no-open");

  const here = dirname(fileURLToPath(import.meta.url));
  const staticDir = resolve(here, "../../web");

  const handle = await startStaticWorkbenchServer({ staticDir, host, port });
  process.stdout.write(`${ansi.bold("NiubiGEO Workbench")} ${ansi.dim("(zero-backend static UI)")}\n`);
  process.stdout.write(`Local:  ${ansi.cyan(handle.url)}\n`);
  process.stdout.write(`API:    https://api.niubigeo.ai/v1 ${ansi.dim("(configurable in top bar)")}\n`);
  process.stdout.write(`${ansi.dim("Press Ctrl+C to stop.")}\n`);

  if (shouldOpen) {
    openBrowser(handle.url);
  }

  await new Promise<void>((resolveStop) => {
    const shutdown = () => {
      const forceTimer = setTimeout(() => process.exit(0), 150);
      handle.close().finally(() => {
        clearTimeout(forceTimer);
        resolveStop();
      });
    };
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  });

  return 0;
}
