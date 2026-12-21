import {
  NiubiGEOClient,
  maskApiKey,
  normalizeBaseUrl,
} from "../../sdk/index.js";
import { clearCliConfig, getConfigPath, resolveRuntimeAuth, saveCliConfig } from "../config.js";
import { ansi, flagBool, flagStr, printJson, promptLine, type ParsedArgs } from "../io.js";

export async function handleAuthCommand(sub: string, args: ParsedArgs): Promise<number> {
  const json = flagBool(args.flags, "json");
  const apiUrlOverride = flagStr(args.flags, "api-url", "base-url");

  if (sub === "login" || sub === "set") {
    let key = args.positionals[0] || flagStr(args.flags, "key", "api-key") || "";
    if (!key) {
      if (!process.stdin.isTTY) {
        throw new Error("Missing API key. Pass <ngk_live_...> or set NIUBIGEO_API_KEY.");
      }
      key = await promptLine("NiubiGEO API Key (ngk_live_...): ");
    }
    if (!key) {
      throw new Error("API key cannot be empty.");
    }

    const baseUrl = normalizeBaseUrl(apiUrlOverride || resolveRuntimeAuth({}).apiUrl);
    const client = new NiubiGEOClient({ apiKey: key, baseUrl });
    const me = await client.getMe();
    const configPath = saveCliConfig({ apiKey: key, apiUrl: baseUrl });

    if (json) {
      printJson({
        saved: true,
        config_path: configPath,
        api_url: baseUrl,
        key: maskApiKey(key),
        workspace: me.workspace,
        credits: me.credits,
        usage_tier: me.usage_tier,
      });
      return 0;
    }

    process.stdout.write(
      `${ansi.green("Connected")} · ${me.workspace.name} · Tier ${me.usage_tier} · ${me.credits.available.toLocaleString()} credits available\n`
    );
    process.stdout.write(`${ansi.dim(`Saved key (${maskApiKey(key)}) to ${configPath} (0600)`)}\n`);
    return 0;
  }

  if (sub === "clear" || sub === "logout") {
    const removed = clearCliConfig();
    if (json) {
      printJson({ cleared: removed, config_path: getConfigPath() });
      return 0;
    }
    process.stdout.write(removed ? "Removed saved API key.\n" : "No saved API key found.\n");
    return 0;
  }

  if (sub === "status" || !sub) {
    const auth = resolveRuntimeAuth({
      key: flagStr(args.flags, "key", "api-key"),
      apiUrl: apiUrlOverride,
    });
    if (!auth.apiKey) {
      if (json) {
        printJson({ authenticated: false, api_url: auth.apiUrl, config_path: getConfigPath() });
        return 0;
      }
      process.stdout.write(`Not authenticated. Run ${ansi.bold("niubigeo login")} or set ${ansi.bold("NIUBIGEO_API_KEY")}.\n`);
      process.stdout.write(`Get a key: https://niubigeo.ai/platform\n`);
      return 0;
    }

    const client = new NiubiGEOClient({ apiKey: auth.apiKey, baseUrl: auth.apiUrl });
    const me = await client.getMe();
    if (json) {
      printJson({
        authenticated: true,
        source: auth.keySource,
        api_url: auth.apiUrl,
        key: maskApiKey(auth.apiKey),
        me,
      });
      return 0;
    }
    process.stdout.write(`${ansi.green("● Connected")} (${auth.keySource})\n`);
    process.stdout.write(`API URL:   ${auth.apiUrl}\n`);
    process.stdout.write(`Key:       ${maskApiKey(auth.apiKey)} (${me.api_key.name || me.api_key.key_id})\n`);
    process.stdout.write(`Workspace: ${me.workspace.name}\n`);
    process.stdout.write(`Tier:      Tier ${me.usage_tier} (${me.limits.requests_per_minute} rpm, ${me.limits.max_concurrent_runs} concurrent)\n`);
    process.stdout.write(`Credits:   ${me.credits.available.toLocaleString()} available (${me.credits.held} held)\n`);
    return 0;
  }

  throw new Error(`Unknown auth subcommand: ${sub}. Use: set | login | status | clear`);
}
