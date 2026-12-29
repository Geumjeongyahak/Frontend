/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { compareRuns } = require("./compare.cjs");
const { decodePng, encodePng, diffPng } = require("./png.cjs");

const before = "a".repeat(40) + "-1798570434656-12345678";
const after = "b".repeat(40) + "-1798570434657-12345678";
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
function fixture(root, run, pixel, browser = "145.0.1.2") {
  const width = 390,
    height = 844;
  const pixels = Buffer.alloc(width * height * 4, 255);
  pixels[0] = pixel;
  const png = encodePng(width, height, pixels);
  const dir = path.join(root, ".quality-results", "verification-public", run, "login-390");
  fs.mkdirSync(dir, { recursive: true });
  const median = { loadMs: 10, requests: 2, transferBytes: 40, jsEncodedBytes: 20, overflowPx: 0 };
  fs.writeFileSync(path.join(dir, "capture.png"), png);
  fs.writeFileSync(
    path.join(dir, "metrics.json"),
    JSON.stringify({
      run,
      revision: run.slice(0, 40),
      browser,
      viewport: { width, height },
      route: "/login",
      final: "/login",
      locale: "ko-KR",
      timezone: "Asia/Seoul",
      clock: "2025-01-15T03:00:00Z",
      captureSha: hash(png),
      cold: { median },
      warm: { median },
    }),
  );
  return png;
}
test("generates local before/after and changed-pixel images and marks uncollected coverage", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "public-compare-"));
  try {
    const a = fixture(root, before, 255);
    const b = fixture(root, after, 0);
    const diff = diffPng(a, b);
    assert.equal(diff.changed, 1);
    assert.deepEqual([...decodePng(diff.png).pixels.subarray(0, 4)], [255, 0, 0, 255]);
    const result = compareRuns(root, before, after);
    assert.deepEqual(result.counts, { compared: 1, missing: 27, incompatible: 0 });
    const html = fs.readFileSync(path.join(result.output, "index.html"), "utf8");
    assert.match(html, /변경 픽셀 1 \/ 329160/);
    assert.match(html, /미수집/);
    assert.match(html, /warm loadMs/);
    assert.doesNotMatch(html, /https?:|<script|<a\s/i);
    assert.equal(fs.readdirSync(path.join(result.output, "assets")).length, 3);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
test("rejects mismatched environments and tampered captures", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "public-compare-"));
  try {
    fixture(root, before, 255);
    fixture(root, after, 0, "146.0.1.2");
    assert.equal(compareRuns(root, before, after).counts.incompatible, 1);
    fixture(root, after, 0);
    fs.writeFileSync(
      path.join(root, ".quality-results", "verification-public", after, "login-390", "capture.png"),
      "invalid",
    );
    assert.equal(compareRuns(root, before, after).counts.incompatible, 1);
    assert.throws(() => compareRuns(root, "../escape", after), /Invalid run ID/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
test("rejects corrupt or mismatched PNG data", () => {
  const a = encodePng(1, 1, Buffer.from([1, 2, 3, 255]));
  const b = Buffer.from(a);
  b[20] ^= 1;
  assert.throws(() => decodePng(b));
  assert.throws(() => diffPng(a, encodePng(2, 1, Buffer.alloc(8))), /dimensions/);
});
