/* eslint-disable @typescript-eslint/no-require-imports */
const { spawn, spawnSync, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");

const site = "http://127.0.0.1:3001";
const api = "http://127.0.0.1:18081";
const proxy = "http://127.0.0.1:18082";
const results = ".quality-results/verification-public";
const nextEnv = Object.fromEntries(
  ["PATH", "Path", "SystemRoot", "SYSTEMROOT", "HOME", "USERPROFILE", "TEMP", "TMP", "COMSPEC"]
    .filter((key) => process.env[key] !== undefined)
    .map((key) => [key, process.env[key]]),
);
Object.assign(nextEnv, {
  NODE_ENV: "production",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_PUBLIC_API_BASE_URL: api,
  NEXT_PUBLIC_DEPLOY_TARGET: "CI",
  HTTP_PROXY: proxy,
  HTTPS_PROXY: proxy,
  ALL_PROXY: proxy,
  NO_PROXY: "127.0.0.1",
  TZ: "Asia/Seoul",
});

function revision() {
  return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
}

function build() {
  for (const file of [".env", ".env.local", ".env.production", ".env.production.local"]) {
    if (fs.existsSync(file))
      throw new Error("Remove local environment files from the verification worktree");
  }
  const result = spawnSync(
    process.execPath,
    [
      require.resolve("next/dist/bin/next"),
      "build",
      ...(process.platform === "win32" ? ["--webpack"] : []),
    ],
    {
      env: nextEnv,
      stdio: "inherit",
    },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
  finishBuild(result.status);
}

function finishBuild(status) {
  for (const file of [
    ".next/BUILD_ID",
    ".next/required-server-files.json",
    ".next/standalone/server.js",
    ".next/server/app-paths-manifest.json",
    ".next/static",
  ]) {
    if (!fs.existsSync(file)) throw new Error("Incomplete build: " + file);
  }
  copyTree(".next/static", ".next/standalone/.next/static");
  copyTree("public", ".next/standalone/public");
  fs.mkdirSync(results, { recursive: true });
  fs.writeFileSync(
    path.join(results, "build.json"),
    JSON.stringify(
      {
        revision: revision(),
        buildId: fs.readFileSync(".next/BUILD_ID", "utf8").trim(),
        api,
        buildExitCode: status,
      },
      null,
      2,
    ),
  );
}

function copyTree(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const destination = path.join(to, entry.name);
    if (entry.isDirectory()) copyTree(source, destination);
    else if (entry.isFile()) fs.copyFileSync(source, destination);
    else throw new Error("Unexpected build artifact: " + source);
  }
}

function serve() {
  const marker = JSON.parse(fs.readFileSync(path.join(results, "build.json"), "utf8"));
  if (
    marker.revision !== revision() ||
    marker.api !== api ||
    marker.buildId !== fs.readFileSync(".next/BUILD_ID", "utf8").trim()
  ) {
    throw new Error("Run the isolated build first");
  }
  const server = http.createServer((request, response) => {
    let url;
    try {
      url = new URL(request.url);
    } catch {
      response.writeHead(403).end();
      return;
    }
    if (
      url.origin === api &&
      request.method === "OPTIONS" &&
      url.pathname === "/api/v1/site-contents/history"
    ) {
      response
        .writeHead(204, {
          "Access-Control-Allow-Origin": site,
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Accept",
        })
        .end();
      return;
    }
    if (
      url.origin === api &&
      request.method === "GET" &&
      url.pathname === "/api/v1/site-contents/history"
    ) {
      response.writeHead(200, {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": site,
      });
      response.end(
        JSON.stringify({
          history: [
            { id: 1, title: "테스트 연혁", historyDate: "2025-01-01", detail: "합성 자료" },
          ],
        }),
      );
      return;
    }
    if (
      url.origin !== site ||
      !["GET", "HEAD"].includes(request.method) ||
      (url.pathname === "/_next/image" && !url.searchParams.get("url")?.startsWith("/"))
    ) {
      response.writeHead(403).end();
      return;
    }
    const upstream = http.request(
      {
        hostname: "127.0.0.1",
        port: 3001,
        path: url.pathname + url.search,
        method: request.method,
        headers: { ...request.headers, host: "127.0.0.1:3001" },
      },
      (res) => {
        response.writeHead(res.statusCode ?? 502, res.headers);
        res.pipe(response);
      },
    );
    upstream.on("error", () => response.writeHead(502).end());
    request.pipe(upstream);
  });
  server.on("connect", (_request, socket) => socket.end("HTTP/1.1 403 Forbidden\r\n\r\n"));
  server.on("upgrade", (_request, socket) => socket.destroy());
  server.listen(18082, "127.0.0.1");
  const child = spawn(process.execPath, [".next/standalone/server.js"], {
    env: { ...nextEnv, HOSTNAME: "127.0.0.1", PORT: "3001" },
    stdio: "inherit",
  });
  const stop = () => {
    child.kill();
    server.close();
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
  child.on("exit", (code) => {
    server.close();
    process.exit(code ?? 1);
  });
}

if (require.main === module) {
  if (process.argv[2] === "build") build();
  else if (process.argv[2] === "serve") serve();
  else throw new Error("Use build or serve");
}
module.exports = { site, api, proxy, results, revision };
