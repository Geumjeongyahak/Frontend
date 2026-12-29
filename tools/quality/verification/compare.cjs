/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { decodePng, diffPng } = require("./png.cjs");

const runPattern = /^[a-f0-9]{40}-\d{13}-[a-f0-9]{8}$/;
const cases = [
  ["login", "/login", "/login"],
  ["register", "/register", "/register"],
  ["password-request", "/auth/password-reset", "/auth/password-reset"],
  [
    "password-confirm",
    "/auth/reset-password?email=test%40example.test&code=123456",
    "/auth/reset-password?email=test%40example.test&code=123456",
  ],
  ["email-verification", "/auth/email-verification", "/auth/email-verification"],
  ["admin-login-redirect", "/admin/login", "/login?returnTo=%2Fadmin"],
  ["info-redirect", "/info", "/info/history"],
];
const viewports = new Map([
  [390, 844],
  [768, 1024],
  [769, 1024],
  [1440, 960],
]);
const fields = ["loadMs", "requests", "transferBytes", "jsEncodedBytes", "overflowPx"];
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );

// Reject links at every level, including directories, before reading or writing.
function safePath(root, parts, create = false) {
  let current = fs.realpathSync(root);
  for (const part of parts) {
    if (!part || part === "." || part === ".." || /[\\/]/.test(part))
      throw new Error("Unsafe path");
    current = path.join(current, part);
    if (fs.existsSync(current)) {
      if (fs.lstatSync(current).isSymbolicLink())
        throw new Error("Symbolic links are not supported");
    } else if (create) fs.mkdirSync(current);
  }
  return current;
}
function readLimited(file, limit) {
  const stat = fs.statSync(file);
  if (!stat.isFile() || stat.size > limit) throw new Error("Invalid file");
  return fs.readFileSync(file);
}
function readRun(root, run, slug, route, final, width, height) {
  try {
    const dir = safePath(root, [".quality-results", "verification-public", run, slug]);
    if (
      !fs.existsSync(path.join(dir, "metrics.json")) ||
      !fs.existsSync(path.join(dir, "capture.png"))
    )
      return { state: "missing" };
    const metricsPath = safePath(root, [
      ".quality-results",
      "verification-public",
      run,
      slug,
      "metrics.json",
    ]);
    const imagePath = safePath(root, [
      ".quality-results",
      "verification-public",
      run,
      slug,
      "capture.png",
    ]);
    const m = JSON.parse(readLimited(metricsPath, 128 * 1024).toString("utf8"));
    const image = readLimited(imagePath, 32 * 1024 * 1024);
    if (
      m.run !== run ||
      m.revision !== run.slice(0, 40) ||
      m.route !== route ||
      m.final !== final ||
      m.viewport?.width !== width ||
      m.viewport?.height !== height ||
      typeof m.browser !== "string" ||
      !/^\d+(?:\.\d+){1,4}$/.test(m.browser) ||
      typeof m.locale !== "string" ||
      !/^[a-zA-Z-]{2,20}$/.test(m.locale) ||
      typeof m.timezone !== "string" ||
      !/^[A-Za-z_/+-]{1,60}$/.test(m.timezone) ||
      typeof m.clock !== "string" ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(m.clock) ||
      m.captureSha !== hash(image)
    )
      throw new Error("Invalid metadata");
    const decoded = decodePng(image);
    if (decoded.width !== width || decoded.height !== height) throw new Error("Invalid dimensions");
    const metrics = {};
    for (const temperature of ["cold", "warm"]) {
      metrics[temperature] = {};
      for (const field of fields) {
        const value = m[temperature]?.median?.[field];
        if (value !== null && (typeof value !== "number" || !Number.isFinite(value) || value < 0))
          throw new Error("Invalid metric");
        metrics[temperature][field] = value;
      }
    }
    return {
      state: "ready",
      image,
      metrics,
      environment: [m.browser, m.locale, m.timezone, m.clock],
    };
  } catch {
    return { state: "incompatible" };
  }
}
function metricTable(a, b) {
  const format = (n) => (n === null ? "미측정" : Number(n.toFixed(2)).toLocaleString("en-US"));
  return (
    "<table><thead><tr><th>측정</th><th>이전</th><th>이후</th><th>차이</th></tr></thead><tbody>" +
    ["cold", "warm"]
      .flatMap((t) =>
        fields.map((f) => {
          const x = a[t][f],
            y = b[t][f];
          return (
            "<tr><th>" +
            t +
            " " +
            f +
            "</th><td>" +
            format(x) +
            "</td><td>" +
            format(y) +
            "</td><td>" +
            (x === null || y === null ? "미측정" : format(y - x)) +
            "</td></tr>"
          );
        }),
      )
      .join("") +
    "</tbody></table>"
  );
}
function compareRuns(root, before, after) {
  if (!runPattern.test(before) || !runPattern.test(after)) throw new Error("Invalid run ID");
  safePath(root, [".quality-results"], true);
  const parent = safePath(root, [".quality-results", "verification-public-comparisons"], true);
  const output = fs.mkdtempSync(path.join(parent, "report-"));
  const assets = path.join(output, "assets");
  fs.mkdirSync(assets);
  const rows = [];
  for (const [id, route, final] of cases)
    for (const [width, height] of viewports) {
      const slug = id + "-" + width;
      const a = readRun(root, before, slug, route, final, width, height);
      const b = readRun(root, after, slug, route, final, width, height);
      let state =
        a.state === "missing" || b.state === "missing"
          ? "missing"
          : a.state !== "ready" ||
              b.state !== "ready" ||
              JSON.stringify(a.environment) !== JSON.stringify(b.environment)
            ? "incompatible"
            : "compared";
      let html;
      if (state === "compared") {
        const diff = diffPng(a.image, b.image);
        for (const [suffix, image] of [
          ["before", a.image],
          ["after", b.image],
          ["diff", diff.png],
        ])
          fs.writeFileSync(path.join(assets, slug + "-" + suffix + ".png"), image);
        html =
          '<div class="images">' +
          [
            ["before", "이전"],
            ["after", "이후"],
            ["diff", "변경 영역"],
          ]
            .map(
              ([suffix, label]) =>
                "<figure><figcaption>" +
                label +
                '</figcaption><img alt="' +
                label +
                '" src="assets/' +
                slug +
                "-" +
                suffix +
                '.png"></figure>',
            )
            .join("") +
          "</div>" +
          "<p>변경 픽셀 " +
          diff.changed +
          " / " +
          diff.total +
          "</p>" +
          metricTable(a.metrics, b.metrics);
        rows.push({ slug, state, changed: diff.changed, total: diff.total });
      } else {
        const labels = {
          ready: "수집됨",
          missing: "미수집",
          incompatible: "형식 또는 무결성 오류",
        };
        const reason =
          state === "incompatible" && a.state === "ready" && b.state === "ready"
            ? "실행 환경이 다릅니다."
            : "";
        html =
          "<p>" +
          (state === "missing" ? "미수집" : "비교 불가") +
          " · 이전 " +
          escape(labels[a.state]) +
          " · 이후 " +
          escape(labels[b.state]) +
          " " +
          reason +
          "</p>";
        rows.push({ slug, state, before: a.state, after: b.state });
      }
      rows[rows.length - 1].html = html;
    }
  const counts = Object.fromEntries(
    ["compared", "missing", "incompatible"].map((s) => [
      s,
      rows.filter((r) => r.state === s).length,
    ]),
  );
  const content =
    '<!doctype html><html lang="ko"><meta charset="utf-8">' +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src 'self' file:; style-src 'unsafe-inline'\">" +
    "<title>공개 화면 비교</title><style>body{font:15px system-ui;margin:2rem;max-width:1600px}section{border-top:1px solid #aaa;padding:1rem 0}.images{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem}figure{margin:0}img{width:100%;height:auto}td,th{border:1px solid #bbb;padding:.35rem;text-align:right}table{border-collapse:collapse}</style>" +
    "<h1>공개 화면 비교</h1><p>이전 " +
    escape(before) +
    "<br>이후 " +
    escape(after) +
    "</p><p>비교 " +
    counts.compared +
    " · 미수집 " +
    counts.missing +
    " · 비교 불가 " +
    counts.incompatible +
    "</p><p>빨간색은 달라진 픽셀입니다. 수치는 각 실행의 중앙값입니다.</p>" +
    rows.map((r) => "<section><h2>" + escape(r.slug) + "</h2>" + r.html + "</section>").join("") +
    "</html>";
  fs.writeFileSync(path.join(output, "index.html"), content);
  return { output, counts };
}
if (require.main === module) {
  try {
    if (process.argv.length !== 4) throw new Error("Usage: node compare.cjs BEFORE_RUN AFTER_RUN");
    const result = compareRuns(process.cwd(), process.argv[2], process.argv[3]);
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { compareRuns };
