import { createHash } from "node:crypto";
import { chmodSync, copyFileSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { ansi, flagBool, flagStr, printJson, type ParsedArgs } from "../io.js";

const REPO = "Albert-Weasker/niubigeo";

function resolveAssetName(): string {
  const platform = process.platform;
  const arch = process.arch;

  if (platform === "darwin" && arch === "arm64") return "niubigeo-darwin-arm64";
  if (platform === "darwin" && arch === "x64") return "niubigeo-darwin-x64";
  if (platform === "linux" && arch === "x64") return "niubigeo-linux-x64";
  if (platform === "linux" && arch === "arm64") return "niubigeo-linux-arm64";
  if (platform === "win32" && arch === "x64") return "niubigeo-windows-x64.exe";

  throw new Error(`Unsupported platform for standalone binary upgrade: ${platform}/${arch}`);
}

function isCompiledBinary(): boolean {
  const exe = basename(process.execPath).toLowerCase();
  return exe === "niubigeo" || exe === "niubigeo.exe" || exe.startsWith("niubigeo-");
}

export async function handleUpgradeCommand(args: ParsedArgs, currentVersion: string): Promise<number> {
  const json = flagBool(args.flags, "json");
  const requested = flagStr(args.flags, "version") || "latest";
  const asset = resolveAssetName();

  if (!isCompiledBinary()) {
    const msg =
      "Running from Node/source checkout. Re-run the installer to install the standalone binary: curl -fsSL https://raw.githubusercontent.com/Albert-Weasker/niubigeo/main/install.sh | sh";
    if (json) {
      printJson({ upgraded: false, reason: "not_standalone_binary", message: msg, current_version: currentVersion });
      return 0;
    }
    process.stdout.write(`${msg}\n`);
    return 0;
  }

  const baseUrl =
    requested === "latest"
      ? `https://github.com/${REPO}/releases/latest/download`
      : `https://github.com/${REPO}/releases/download/${requested.startsWith("v") ? requested : `v${requested}`}`;

  const binUrl = `${baseUrl}/${asset}`;
  const sumsUrl = `${baseUrl}/SHA256SUMS`;

  if (!json) {
    process.stdout.write(`Downloading ${asset} (${requested})...\n`);
  }

  const [binRes, sumsRes] = await Promise.all([fetch(binUrl, { redirect: "follow" }), fetch(sumsUrl, { redirect: "follow" })]);
  if (!binRes.ok) {
    throw new Error(`Failed to download ${binUrl} (HTTP ${binRes.status})`);
  }
  if (!sumsRes.ok) {
    throw new Error(`Failed to download ${sumsUrl} (HTTP ${sumsRes.status})`);
  }

  const binBuf = Buffer.from(await binRes.arrayBuffer());
  const sumsText = await sumsRes.text();

  const expectedLine = sumsText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.endsWith(` ${asset}`) || l.endsWith(` *${asset}`));
  if (!expectedLine) {
    throw new Error(`Asset "${asset}" not found in SHA256SUMS`);
  }
  const expectedHash = expectedLine.split(/\s+/)[0]!.toLowerCase();
  const actualHash = createHash("sha256").update(binBuf).digest("hex").toLowerCase();
  if (actualHash !== expectedHash) {
    throw new Error(`SHA256 mismatch for ${asset}: expected ${expectedHash}, got ${actualHash}`);
  }

  const targetPath = process.execPath;
  const stageDir = mkdtempSync(join(tmpdir(), "niubigeo-upgrade-"));
  const stagePath = join(stageDir, asset);
  try {
    writeFileSync(stagePath, binBuf);
    if (process.platform !== "win32") {
      chmodSync(stagePath, 0o755);
      try {
        renameSync(stagePath, targetPath);
      } catch {
        copyFileSync(stagePath, targetPath);
        chmodSync(targetPath, 0o755);
      }
    } else {
      const backupPath = `${targetPath}.old`;
      try {
        rmSync(backupPath, { force: true });
      } catch {
        // ignore
      }
      renameSync(targetPath, backupPath);
      copyFileSync(stagePath, targetPath);
    }
  } finally {
    rmSync(stageDir, { recursive: true, force: true });
  }

  if (json) {
    printJson({
      upgraded: true,
      asset,
      requested,
      sha256: actualHash,
      path: targetPath,
      previous_version: currentVersion,
    });
    return 0;
  }

  process.stdout.write(`${ansi.green("Upgraded")} ${targetPath} (${asset}, sha256 verified)\n`);
  return 0;
}
