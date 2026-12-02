// BMW M4 fan site: a tiny Node.js server with no dependencies.
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");

const PORT = Number(process.env.PORT) || 3000;
const VERSION = process.env.APP_VERSION || "dev";
const ENV = process.env.APP_ENV || "local";
// Set by the pipeline's "simulate bad release" switch: the app starts but reports itself unhealthy.
const BROKEN = process.env.BREAK_HEALTH === "true";

const SPECS = {
  model: "BMW M4 Competition (G82)",
  engine: "3.0L S58 twin-turbo inline-6",
  horsepower: 503,
  torqueNm: 650,
  zeroToHundredSec: 3.9,
  topSpeedKmh: 290,
  gearbox: "8-speed M Steptronic",
};

const PUBLIC_DIR = path.join(__dirname, "..", "public");
// Only these files are served: no path tricks possible.
const STATIC = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/index.html": ["index.html", "text/html; charset=utf-8"],
  "/style.css": ["style.css", "text/css; charset=utf-8"],
  "/app.js": ["app.js", "application/javascript; charset=utf-8"],
};

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function handler(req, res) {
  const url = new URL(req.url, "http://localhost");

  if (url.pathname === "/health") {
    return BROKEN
      ? json(res, 500, { status: "broken" })
      : json(res, 200, { status: "ok" });
  }
  if (url.pathname === "/api/info") {
    return json(res, 200, { service: "bmw-m4-site", version: VERSION, env: ENV, hostname: os.hostname() });
  }
  if (url.pathname === "/api/specs") {
    return json(res, 200, SPECS);
  }

  const file = STATIC[url.pathname];
  if (!file) return json(res, 404, { error: "not found" });
  fs.readFile(path.join(PUBLIC_DIR, file[0]), (err, data) => {
    if (err) return json(res, 500, { error: "cannot read file" });
    res.writeHead(200, { "Content-Type": file[1] });
    res.end(data);
  });
}

function createServer() {
  return http.createServer(handler);
}

module.exports = { createServer, SPECS };

if (require.main === module) {
  createServer().listen(PORT, () => {
    console.log(`BMW M4 site ${VERSION} (${ENV}) listening on port ${PORT}`);
  });
}
