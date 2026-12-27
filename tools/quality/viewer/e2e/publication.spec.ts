import { test, expect } from "@playwright/test";
import fs from "node:fs";

// The injected responses live only in this browser context. No history files are written.
test("published reports load pinned source on demand and reject mismatched lines", async ({
  page,
}) => {
  const report = JSON.parse(fs.readFileSync("dashboard/public/data/snapshot.json", "utf8"));
  const { commit, branch, measuredAt } = report.analysis;
  report.analysis.mode = "analysis";
  const sources = new Map<string, string>(
    report.files.map((f: { path: string; source: string }) => [f.path, f.source]),
  );
  const requests: string[] = [];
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
    const prefix = "https://raw.githubusercontent.com/Geumjeongyahak/Frontend/" + commit + "/";
    if (url.href.startsWith(prefix)) {
      const path = decodeURIComponent(url.href.slice(prefix.length));
      requests.push(path);
      const body = sources.get(path);
      if (!body) return route.abort();
      return route.fulfill({
        body: requests.length === 1 ? "wrong" : body,
        contentType: "text/plain",
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    }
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
  expect(requests).toHaveLength(0);
  await page.locator(".v1-evidence-list .v1-duplicate-row").click();
  const retry = page.getByRole("button", { name: /다시 시도/ });
  await expect(retry).toHaveCount(1);
  await expect(page.locator(".v1-code-line")).not.toHaveCount(0);
  await retry.click();
  await expect(page.locator(".v1-relation-missing")).toHaveCount(0);
  expect(requests).toHaveLength(3);
  const panes = page.locator(".v1-relation-source-box");
  await expect(panes).toHaveCount(2);
  for (const pane of await panes.all()) {
    const key = await pane.getAttribute("data-path");
    await expect(pane.locator(".highlighted").first()).toBeVisible();
    expect((await pane.locator(".v1-code-line code").allTextContents()).join("\n")).toBe(
      sources.get(key!)?.trimEnd(),
    );
  }
  await expect(page.locator(".v1-relation-source-box").first()).toContainText("Lines 1");
});
import { summarize } from "../scripts/prepare-history.mjs";

test("large reports are fetched only for the active branch and explicitly opened dates", async ({
  page,
}) => {
  const snapshot = JSON.parse(fs.readFileSync("dashboard/public/data/snapshot.json", "utf8"));
  snapshot.files = snapshot.files.map(({ path, source }: { path: string; source: string }) => ({
    path,
    lines: source.split("\n").length - Number(source.endsWith("\n")),
  }));
  const data = new Map<string, unknown>(),
    loaded: string[] = [];
  const reports = ["dev", "archive"].map((branch, index) => ({
    name: branch,
    status: index ? "deleted" : "active",
    reports: [0, 1].map((i) => {
      const commit = String(index * 2 + i + 1).repeat(40);
      const report = {
        ...snapshot,
        analysis: { ...snapshot.analysis, mode: "analysis", branch, commit },
      };
      const file = commit + ".json",
        summaryFile = commit + ".summary.json";
      data.set(file, report);
      data.set(summaryFile, summarize(report));
      return {
        id: commit,
        pr: i + 1,
        title: "History " + i,
        commit,
        file,
        summaryFile,
        date: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
      };
    }),
  }));
  data.set("index.json", { schemaVersion: 1, mode: "analysis", branches: reports });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== "127.0.0.1") return route.abort();
    if (!url.pathname.startsWith("/data/")) return route.continue();
    const file = url.pathname.slice(6);
    loaded.push(file);
    return route.fulfill({ json: data.get(file) });
  });
  await page.goto("/");
  const [first, latest] = reports[0].reports;
  await expect(page.locator(".scope-meta")).toContainText("2222222");
  expect([...loaded].sort()).toEqual(["index.json", first.summaryFile, latest.file].sort());
  await page.locator(".v1-plot-point").first().click();
  await expect(page.locator(".v1-pr-card")).toContainText("History 0");
  expect(loaded).not.toContain(first.file);
  await page.getByRole("button", { name: "이 시점의 지표 보기" }).click();
  await expect(page.locator(".scope-meta")).toContainText("1111111");
  expect(loaded).toContain(first.file);
  await page.getByRole("button", { name: "최신 분석으로 돌아가기" }).click();
  await expect(page.locator(".scope-meta")).toContainText("2222222");
  expect(loaded.filter((f) => f === latest.file)).toHaveLength(1);
  await page.locator(".top-branch-select select").selectOption("archive");
  await expect(page.locator(".scope-meta")).toContainText("4444444");
  expect(loaded).not.toContain(reports[1].reports[0].file);
  expect(loaded).toContain(reports[1].reports[0].summaryFile);
});
