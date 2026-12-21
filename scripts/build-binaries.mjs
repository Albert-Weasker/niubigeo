#!/usr/bin/env node
/**
 * Build standalone single-file native binaries for macOS, Linux, and Windows
 * with `dist/web` gzipped and embedded directly in memory so `niubigeo ui`
 * works anywhere with zero Node.js or external file dependencies.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const ROOT = resolve(new URL("..", import.meta.url).pathname);
const WEB_DIR = join(ROOT, "dist", "web");
const EMBED_DIR = join(ROOT, "dist", ".embed");
const BIN_OUT_DIR = join(ROOT, "dist", "bin");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

const ALL_TARGETS = [
  { bunTarget: "bun-darwin-arm64", outName: "niubigeo-darwin-arm64" },
  { bunTarget: "bun-darwin-x64", outName: "niubigeo-darwin-x64" },
  { bunTarget: "bun-linux-x64", outName: "niubigeo-linux-x64" },
  { bunTarget: "bun-linux-arm64", outName: "niubigeo-linux-arm64" },
  { bunTarget: "bun-windows-x64", outName: "niubigeo-windows-x64.exe" },
];

function findBun() {
  const candidates = [process.env.BUN_BIN, "bun", join(process.env.HOME || "", ".bun", "bin", "bun")].filter(Boolean);
  for (const bin of candidates) {
    try {
      execFileSync(bin, ["--version"], { stdio: "ignore" });
      return bin;
    } catch {
      // try next
    }
  }
  throw new Error("Bun is required to compile standalone binaries. Install Bun from https://bun.sh");
}

function collectFiles(dir, base = dir) {
  const entries = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      entries.push(...collectFiles(full, base));
    } else if (entry.isFile()) {
      entries.push({ full, rel: relative(base, full).replace(/\\/g, "/") });
    }
  }
  return entries.sort((a, b) => a.rel.localeCompare(b.rel));
}

function generateEmbeddedEntry() {
  if (!existsSync(join(WEB_DIR, "index.html"))) {
    console.log("Building dist/web first...");
    execFileSync("npm", ["run", "build:web"], { cwd: ROOT, stdio: "inherit" });
  }

  rmSync(EMBED_DIR, { recursive: true, force: true });
  mkdirSync(EMBED_DIR, { recursive: true });

  const files = collectFiles(WEB_DIR);
  const manifest = {};
  let rawBytes = 0;
  let gzBytes = 0;
  for (const { full, rel } of files) {
    const raw = readFileSync(full);
    const gz = gzipSync(raw, { level: 9 });
    rawBytes += raw.length;
    gzBytes += gz.length;
    manifest[rel] = {
      contentType: MIME_TYPES[extname(rel).toLowerCase()] || "application/octet-stream",
      gzipBase64: gz.toString("base64"),
    };
  }

  const assetsModulePath = join(EMBED_DIR, "embedded-web.generated.ts");
  writeFileSync(
    assetsModulePath,
    `import type { EmbeddedWebAssetMap } from "../../src/cli/static-server.js";\n` +
      `export const EMBEDDED_WEB_ASSETS: EmbeddedWebAssetMap = ${JSON.stringify(manifest)};\n`,
    "utf8"
  );

  const entryPath = join(EMBED_DIR, "bin-entry.ts");
  writeFileSync(
    entryPath,
    `import { registerEmbeddedWebAssets } from "../../src/cli/static-server.js";\n` +
      `import { runCli } from "../../src/cli/index.js";\n` +
      `import { EMBEDDED_WEB_ASSETS } from "./embedded-web.generated.js";\n\n` +
      `registerEmbeddedWebAssets(EMBEDDED_WEB_ASSETS);\n` +
      `const code = await runCli(process.argv.slice(2));\n` +
      `process.exitCode = code;\n`,
    "utf8"
  );

  console.log(
    `Embedded ${files.length} static web assets (${(rawBytes / 1024).toFixed(1)} KB raw -> ${(gzBytes / 1024).toFixed(1)} KB gzipped)`
  );
  return entryPath;
}

function parseTargetFilter() {
  const argIdx = process.argv.indexOf("--targets");
  if (argIdx !== -1 && process.argv[argIdx + 1]) {
    const wanted = new Set(process.argv[argIdx + 1].split(",").map((s) => s.trim()));
    return ALL_TARGETS.filter((t) => wanted.has(t.outName) || wanted.has(t.bunTarget));
  }
  return ALL_TARGETS;
}

const bunBin = findBun();
const entryPath = generateEmbeddedEntry();
const targets = parseTargetFilter();

mkdirSync(BIN_OUT_DIR, { recursive: true });
const checksums = [];

for (const { bunTarget, outName } of targets) {
  const outPath = join(BIN_OUT_DIR, outName);
  console.log(`\nCompiling ${outName} (${bunTarget})...`);
  let compiled = false;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      execFileSync(
        bunBin,
        ["build", "--compile", "--minify", `--target=${bunTarget}`, "--outfile", outPath, entryPath],
        { cwd: ROOT, stdio: "inherit" }
      );
      compiled = true;
      break;
    } catch (err) {
      if (attempt === 3) throw err;
      console.warn(`  Retry ${attempt}/3 for ${outName}...`);
    }
  }
  if (!compiled) throw new Error(`Failed to compile ${outName}`);
  const buf = readFileSync(outPath);
  const sha = createHash("sha256").update(buf).digest("hex");
  checksums.push(`${sha}  ${outName}`);
  console.log(`  -> ${outName}: ${(buf.length / 1024 / 1024).toFixed(2)} MB (sha256: ${sha.slice(0, 12)}...)`);
}

writeFileSync(join(BIN_OUT_DIR, "SHA256SUMS"), checksums.join("\n") + "\n", "utf8");
console.log(`\nWrote ${join(BIN_OUT_DIR, "SHA256SUMS")}`);
