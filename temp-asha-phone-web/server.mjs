import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, "dist");
const PORT = Number.parseInt(process.env.PORT ?? "3001", 10);
const BACKEND_HOST = process.env.BACKEND_HOST ?? "127.0.0.1";
const BACKEND_PORT = Number.parseInt(process.env.BACKEND_PORT ?? "4000", 10);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
};

// Pooled HTTP keep-alive agent for concurrent requests to Express backend
const backendAgent = new http.Agent({
  keepAlive: true,
  maxSockets: 64,
  maxFreeSockets: 16,
  timeout: 30_000,
});

// Preload dist/ assets in memory so static files serve in <1ms under high concurrency
const staticAssetCache = new Map();

function loadStaticAssets(dir, prefix = "") {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const key = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      loadStaticAssets(full, key);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      staticAssetCache.set(key, {
        body: fs.readFileSync(full),
        contentType: MIME[ext] ?? "application/octet-stream",
        cacheControl: ext === ".html" ? "no-store" : "public, max-age=3600",
      });
    }
  }
}
loadStaticAssets(DIST_DIR);

function proxyToBackend(req, res) {
  const remoteIp = req.socket?.remoteAddress ?? "";
  const existingFwd = req.headers["x-forwarded-for"];
  const forwardedFor = existingFwd
    ? `${String(existingFwd)}, ${remoteIp}`
    : remoteIp;

  const headers = {
    ...req.headers,
    host: `${BACKEND_HOST}:${BACKEND_PORT}`,
    "x-forwarded-for": forwardedFor,
    "x-forwarded-host": req.headers.host ?? `localhost:${PORT}`,
    "x-forwarded-proto": req.headers["x-forwarded-proto"] ?? "http",
  };
  delete headers.connection;

  const upstreamReq = http.request(
    {
      hostname: BACKEND_HOST,
      port: BACKEND_PORT,
      path: req.url,
      method: req.method,
      agent: backendAgent,
      timeout: 25_000,
      headers,
    },
    (upstreamRes) => {
      if (res.headersSent) return;
      res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers);
      upstreamRes.pipe(res);
    }
  );

  upstreamReq.on("timeout", () => {
    upstreamReq.destroy(new Error("Upstream backend timeout"));
  });

  upstreamReq.on("error", () => {
    if (res.headersSent || res.writableEnded) return;
    res.writeHead(502, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        ok: false,
        error: {
          code: "BACKEND_UNAVAILABLE",
          message: "SwasthSetu backend service is temporarily busy or unavailable.",
        },
      })
    );
  });

  req.on("error", () => {
    upstreamReq.destroy();
  });

  res.on("close", () => {
    if (!res.writableEnded) {
      upstreamReq.destroy();
    }
  });

  req.pipe(upstreamReq);
}

const server = http.createServer((req, res) => {
  try {
    const reqUrl = new URL(req.url ?? "/", `http://localhost:${PORT}`);
    if (reqUrl.pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ ok: true, service: "swasthsetu-asha-phone-web", port: PORT }));
      return;
    }

    if (reqUrl.pathname.startsWith("/api/v1") || reqUrl.pathname === "/ready") {
      proxyToBackend(req, res);
      return;
    }

    let relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, "");
    if (!relPath) relPath = "index.html";

    const asset = staticAssetCache.get(relPath) ?? staticAssetCache.get("index.html");
    if (!asset) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not Found");
      return;
    }

    res.writeHead(200, {
      "Content-Type": asset.contentType,
      "Content-Length": asset.body.length,
      "Cache-Control": asset.cacheControl,
    });
    res.end(asset.body);
  } catch {
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: { code: "INTERNAL_ERROR", message: "Request error" } }));
    }
  }
});

// Keep-alive timeouts aligned for ngrok / Cloudflare / reverse tunnels
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
server.requestTimeout = 30_000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`SwasthSetu ASHA Phone App running at http://localhost:${PORT}`);
});
