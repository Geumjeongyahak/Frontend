import { test, expect } from "@playwright/test";
import fs from "node:fs";

// The injected responses live only in this browser context. No history files are written.
test("source-free publication retains line counts, metric navigation and location evidence", async ({
  page,
}) => {
  const report = JSON.parse(fs.readFileSync("dashboard/public/data/snapshot.json", "utf8"));
  const { commit, branch, measuredAt } = report.analysis;
  report.analysis.mode = "analysis";
  report.files = report.files.map(({ path, source }: { path: string; source: string }) => ({
    path,
    lines: source.length
      ? source.replace(/\r\n/g, "\n").split("\n").length - Number(source.endsWith("\n"))
      : 0,
  }));
  const total = report.files.reduce((sum: number, f: { lines: number }) => sum + f.lines, 0);
  const file = "branches/test/reports/" + commit + ".json";
  const entry = { id: commit, commit, file, pr: null, date: measuredAt, title: "Test" };
  const manifest = {
    schemaVersion: 1,
    mode: "analysis",
    branches: [{ name: branch, status: "active", reports: [entry] }],
  };
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== "127.0.0.1") return route.abort();
    if (url.pathname === "/data/index.json") return route.fulfill({ json: manifest });
    if (url.pathname === "/data/" + file) return route.fulfill({ json: report });
    return route.continue();
  });
  await page.goto("/?demo=1");
  await expect(page.locator(".scope-meta")).toContainText(total.toLocaleString("ko-KR") + "줄");
  await expect(page.locator(".fixture-label")).toHaveCount(0);
  await page.locator('[data-scope-id="file:src/duplicate-a.ts"] .node-label').click();
  await page.locator(".metric[data-metric=dup]").click();
  await page.locator(".v1-evidence-list .v1-duplicate-row").click();
  await expect(page.locator(".v1-relation-missing")).toHaveCount(2);
  await expect(page.locator(".v1-code-line")).toHaveCount(0);
  await expect(page.locator(".v1-relation-source-box").first()).toContainText("Lines 1");
});
