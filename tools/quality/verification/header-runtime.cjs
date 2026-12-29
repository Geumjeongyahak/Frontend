/* eslint-disable @typescript-eslint/no-require-imports */
const { spawn, spawnSync, execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const markerPath = path.resolve(".quality-results/header/build.json");
const api = "http://127.0.0.1:18081";
const env = Object.fromEntries(
  ["PATH", "Path", "SystemRoot", "SYSTEMROOT", "HOME", "USERPROFILE", "TEMP", "TMP", "COMSPEC"]
    .filter((key) => process.env[key] !== undefined)
    .map((key) => [key, process.env[key]]),
);
Object.assign(env, {
  NODE_ENV: "production",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_PUBLIC_API_BASE_URL: api,
  NEXT_PUBLIC_DEPLOY_TARGET: "CI",
  HTTP_PROXY: "http://127.0.0.1:9",
  HTTPS_PROXY: "http://127.0.0.1:9",
  ALL_PROXY: "http://127.0.0.1:9",
  NO_PROXY: "127.0.0.1",
  TZ: "Asia/Seoul",
});
const revision = () => execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const buildId = () => fs.readFileSync(".next/BUILD_ID", "utf8").trim();
function assertServiceClean() {
  const changes = execFileSync(
    "git",
    [
      "status",
      "--porcelain",
      "--untracked-files=all",
      "--",
      "app",
      "components",
      "api",
      "hooks",
      "pwa",
      "lib",
      "styles",
      "config",
      "public",
      "next.config.ts",
      "middleware.ts",
      "package.json",
      "package-lock.json",
      "tsconfig.json",
    ],
    { encoding: "utf8" },
  );
  if (changes.trim()) throw new Error("Service files must match the recorded revision");
}
function build() {
  assertServiceClean();
  for (const file of [".env", ".env.local", ".env.production", ".env.production.local"]) {
    if (fs.existsSync(file)) throw new Error("Local environment files are not allowed");
  }
  const result = spawnSync(
    process.execPath,
    [
      require.resolve("next/dist/bin/next"),
      "build",
      ...(process.platform === "win32" ? ["--webpack"] : []),
    ],
    { env, stdio: "inherit" },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
  finish();
}
function copyTree(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const destination = path.join(to, entry.name);
    if (entry.isDirectory()) copyTree(source, destination);
    else if (entry.isFile()) fs.copyFileSync(source, destination);
    else throw new Error("Unexpected build artifact");
  }
}
function finish() {
  for (const file of [
    ".next/BUILD_ID",
    ".next/required-server-files.json",
    ".next/standalone/server.js",
    ".next/static",
  ]) {
    if (!fs.existsSync(file)) throw new Error("Incomplete build: " + file);
  }
  copyTree(".next/static", ".next/standalone/.next/static");
  copyTree("public", ".next/standalone/public");
  fs.mkdirSync(path.dirname(markerPath), { recursive: true });
  fs.writeFileSync(
    markerPath,
    JSON.stringify({ revision: revision(), buildId: buildId(), api }, null, 2),
  );
}
function serve() {
  assertServiceClean();
  const marker = JSON.parse(fs.readFileSync(markerPath, "utf8"));
  if (marker.revision !== revision() || marker.buildId !== buildId() || marker.api !== api)
    throw new Error("Run the header build for the current revision first");
  const child = spawn(process.execPath, [".next/standalone/server.js"], {
    env: { ...env, HOSTNAME: "127.0.0.1", PORT: "3003" },
    stdio: "inherit",
  });
  process.on("SIGTERM", () => child.kill());
  process.on("SIGINT", () => child.kill());
  child.on("exit", (code) => process.exit(code ?? 1));
}
if (process.argv[2] === "build") build();
else if (process.argv[2] === "serve") serve();
else throw new Error("Use build or serve");
