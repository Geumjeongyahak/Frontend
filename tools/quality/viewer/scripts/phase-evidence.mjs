import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const sha = (v) => (typeof v === "string" && /^[a-f0-9]{40}$/i.test(v) ? v : null);
const number = (v) => (Number.isSafeInteger(v) && v > 0 ? v : null);
const task = (v) => (typeof v === "string" && /^P\d+-\d{2}(?:-[A-Za-z0-9]+)*$/.test(v) ? v : null);
const label = (v) =>
  typeof v === "string" &&
  v.length <= 300 &&
  !/[\r\n<>]|https?:|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:token|password|secret)\s*[:=]/i.test(v)
    ? v
    : null;
const metric = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
function median(v) {
  if (!v || typeof v !== "object") return null;
  const result = Object.fromEntries(
    ["loadMs", "requests", "transferBytes", "jsEncodedBytes", "overflowPx"].map((key) => [
      key,
      metric(v[key]),
    ]),
  );
  return Object.values(result).every((value) => value !== null) ? result : null;
}

export function sanitizePhaseEvidence(progress, reports, fsd) {
  const validFsd =
    ["pass", "findings"].includes(fsd?.status) &&
    Number.isSafeInteger(fsd.count) &&
    fsd.count >= 0 &&
    (fsd.status === "pass" ? fsd.count === 0 : fsd.count > 0);
  const completed = (Array.isArray(progress?.completed) ? progress.completed : [])
    .filter((entry) => task(entry?.task) && number(entry?.pr) && sha(entry?.mergeCommit))
    .map((entry) => ({
      task: task(entry.task),
      pr: number(entry.pr),
      commit: sha(entry.mergeCommit),
      assignment: ["luna-high", "astra-medium"].includes(entry.assignment)
        ? entry.assignment
        : null,
      checks: label(entry.checks),
      review: label(entry.review),
    }));
  return {
    fsd: validFsd ? { status: fsd.status, count: fsd.count } : { status: "unknown", count: null },
    progress: {
      available: !!progress && Array.isArray(progress.completed),
      phase: Number.isSafeInteger(progress?.phase) && progress.phase >= 0 ? progress.phase : null,
      task: task(progress?.task),
      pr: number(progress?.pr),
      status: ["in_progress", "completed", "blocked", "planned"].includes(progress?.status)
        ? progress.status
        : null,
      completed,
    },
    performance: (Array.isArray(reports) ? reports : []).flatMap((rows, index) =>
      (Array.isArray(rows) ? rows : []).flatMap((row) => {
        const pathname = typeof row?.route === "string" ? row.route.split(/[?#]/, 1)[0] : "";
        const route =
          /^\/(?!\/)[\w/()[\]@.-]*$/.test(pathname) && !pathname.includes("..") ? pathname : null;
        const width = number(row?.viewport?.width),
          height = number(row?.viewport?.height);
        const cold = median(row?.cold?.median),
          warm = median(row?.warm?.median);
        if (!route || !width || !height || !sha(row?.revision) || !cold || !warm || index > 1)
          return [];
        return [
          {
            phase: index === 0 ? "P0" : "P1",
            route,
            width,
            height,
            revision: sha(row.revision),
            cold,
            warm,
          },
        ];
      }),
    ),
  };
}

function runFsd(root) {
  // Resolve the existing TypeScript dependency from the viewer when root dependencies are absent.
  const modules = fileURLToPath(new URL("../node_modules", import.meta.url));
  const script =
    "const c = require(process.argv[1]); const e = c.check(c.checkout(process.argv[2])); process.stdout.write(JSON.stringify({status:e.length?'findings':'pass',count:e.length}));";
  const result = spawnSync(
    process.execPath,
    ["-e", script, resolve(root, "scripts/migration/check-fsd.cjs"), root],
    {
      encoding: "utf8",
      timeout: 120000,
      maxBuffer: 1024 * 1024,
      env: {
        ...process.env,
        NODE_PATH: [modules, process.env.NODE_PATH]
          .filter(Boolean)
          .join(process.platform === "win32" ? ";" : ":"),
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  if (result.status !== 0) throw new Error("FSD check unavailable");
  return JSON.parse(result.stdout);
}

export function readPhaseEvidence(root, run = runFsd) {
  const read = (file) => {
    try {
      return JSON.parse(readFileSync(resolve(root, "docs/migration", file), "utf8"));
    } catch {
      return null;
    }
  };
  let fsd;
  try {
    fsd = run(root);
  } catch {
    fsd = null;
  }
  const p0 = [read("reports/P0-06-public.json"), read("reports/P0-06-schedule.json")].flatMap(
    (rows) => (Array.isArray(rows) ? rows : []),
  );
  return sanitizePhaseEvidence(
    read("progress.json"),
    [p0, read("reports/P1-06-performance.json")],
    fsd,
  );
}
