import { createServer, type Server } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { gunzipSync } from "node:zlib";

const MIME_TYPES: Record<string, string> = {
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

export interface EmbeddedWebAsset {
  contentType: string;
  gzipBase64: string;
}

export type EmbeddedWebAssetMap = Record<string, EmbeddedWebAsset>;

let registeredEmbeddedAssets: EmbeddedWebAssetMap | null = null;

export function registerEmbeddedWebAssets(assets: EmbeddedWebAssetMap | null): void {
  registeredEmbeddedAssets = assets;
}

export function getEmbeddedWebAssets(): EmbeddedWebAssetMap | null {
  return registeredEmbeddedAssets;
}

export interface StaticServerHandle {
  server: Server;
  url: string;
  port: number;
  close: () => Promise<void>;
}

/**
 * Pure read-only static asset server for `niubigeo ui`.
 * Zero API proxy, zero backend logic, zero database.
 * Serves from in-memory embedded assets in standalone native binaries,
 * or falls back to `staticDir` on disk when running from source.
 */
export async function startStaticWorkbenchServer(opts: {
  staticDir?: string;
  embeddedAssets?: EmbeddedWebAssetMap | null;
  host?: string;
  port?: number;
}): Promise<StaticServerHandle> {
  const embedded = opts.embeddedAssets !== undefined ? opts.embeddedAssets : registeredEmbeddedAssets;
  const useEmbedded = Boolean(embedded && embedded["index.html"]);

  let root = "";
  if (!useEmbedded) {
    root = resolve(opts.staticDir || "");
    if (!opts.staticDir || !existsSync(join(root, "index.html"))) {
      throw new Error(`Static workbench assets not found in ${root || "(unset)"}. Run "npm run build" first.`);
    }
  }

  const decodedCache = new Map<string, Buffer>();
  const getEmbeddedBuffer = (key: string): Buffer => {
    let buf = decodedCache.get(key);
    if (!buf) {
      const entry = embedded![key]!;
      buf = gunzipSync(Buffer.from(entry.gzipBase64, "base64"));
      decodedCache.set(key, buf);
    }
    return buf;
  };

  const host = opts.host || "127.0.0.1";
  const requestedPort = opts.port ?? 8787;

  const server = createServer((req, res) => {
    const method = (req.method || "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Method Not Allowed");
      return;
    }

    const rawUrl = req.url || "/";
    let pathname = "/";
    try {
      pathname = decodeURIComponent(rawUrl.split("?")[0] || "/");
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Bad Request");
      return;
    }
    const safeRel = normalize(pathname)
      .replace(/\\/g, "/")
      .replace(/^(\.\.\/)+/, "")
      .replace(/^\/+/, "");

    if (useEmbedded) {
      const candidate = safeRel && embedded![safeRel] ? safeRel : "index.html";
      const asset = embedded![candidate]!;
      const cacheControl = candidate === "index.html" ? "no-cache" : "public, max-age=3600";
      try {
        const data = getEmbeddedBuffer(candidate);
        res.writeHead(200, {
          "Content-Type": asset.contentType,
          "Content-Length": String(data.length),
          "Cache-Control": cacheControl,
          "X-Content-Type-Options": "nosniff",
        });
        res.end(method === "HEAD" ? undefined : data);
      } catch {
        res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Internal Server Error");
      }
      return;
    }

    let filePath = resolve(root, safeRel || "index.html");

    if (!filePath.startsWith(root)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }

    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = join(filePath, "index.html");
    }

    // SPA fallback for client routes
    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      filePath = join(root, "index.html");
    }

    const ext = extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
    const cacheControl = filePath.endsWith("index.html") ? "no-cache" : "public, max-age=3600";

    try {
      const data = readFileSync(filePath);
      res.writeHead(200, {
        "Content-Type": contentType,
        "Content-Length": String(data.length),
        "Cache-Control": cacheControl,
        "X-Content-Type-Options": "nosniff",
      });
      res.end(method === "HEAD" ? undefined : data);
    } catch {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Internal Server Error");
    }
  });

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(requestedPort, host, () => resolveListen());
  });

  const addr = server.address();
  const actualPort = typeof addr === "object" && addr ? addr.port : requestedPort;
  const url = `http://${host}:${actualPort}`;

  return {
    server,
    url,
    port: actualPort,
    close: () =>
      new Promise<void>((resClose, rejClose) => {
        server.close((err) => (err ? rejClose(err) : resClose()));
        if (typeof server.closeAllConnections === "function") {
          server.closeAllConnections();
        }
      }),
  };
}
