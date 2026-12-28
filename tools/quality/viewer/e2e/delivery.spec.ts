import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { summarize } from "../scripts/prepare-history.mjs";

test("compressed history keeps a working snapshot and retries damaged summaries independently", async ({
  page,
}) => {
  const fixture = JSON.parse(readFileSync("dashboard/public/data/snapshot.json", "utf8"));
  fixture.files = fixture.files.map(({ path, source }: { path: string; source: string }) => ({
    path,
    lines: source.split("\n").length - Number(source.endsWith("\n")),
  }));
  const reports = Array.from({ length: 30 }, (_, i) => {
    const commit = (i + 1).toString(16).padStart(40, "0");
    return {
      commit,
      id: commit,
      pr: i + 1,
      date: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
      packed: 1,
      title: "최신 " + (i + 1),
      originalTitle: "최초 제목",
      file: commit + ".json",
      summaryFile: commit + ".summary.json",
    };
  });
  let retry = false;
  const seen = new Set<string>();
  await page.route("**/data/**", (route) => {
    const file = new URL(route.request().url()).pathname.slice(6);
    seen.add(file);
    if (file === "index.json")
      return route.fulfill({
        json: {
          schemaVersion: 1,
          mode: "analysis",
          baseline: reports[0].commit,
          branches: [{ name: "dev", status: "active", reports }],
        },
      });
    if (file === reports[29].file + ".gz" || (!retry && file === reports[25].summaryFile + ".gz"))
      return route.fulfill({ status: 503, body: "unavailable" });
    const snapshot = {
      ...fixture,
      analysis: { ...fixture.analysis, mode: "analysis", commit: file.slice(0, 40), branch: "dev" },
    };
    return route.fulfill({
      body: gzipSync(JSON.stringify(file.includes(".summary.") ? summarize(snapshot) : snapshot)),
    });
  });
  await page.goto("/");
  await expect(page.getByText(/최신 보고서 조회 실패/)).toBeVisible();
  await expect(page.locator(".metric.active")).toHaveAttribute("data-metric", "ccMax");
  await expect(page.locator(".v1-pr-body h4")).toContainText("최신 29");
  const retryButton = page.getByRole("button", { name: "일부 이력 조회 실패 · 다시 시도" });
  await expect(retryButton).toBeVisible();
  expect(seen.has(reports[0].summaryFile + ".gz")).toBe(false);
  retry = true;
  await retryButton.click();
  await expect(retryButton).toHaveCount(0);
  await page.locator(".quality-metadata summary").first().click();
  await expect(page.getByText("최초 수집 제목 · 최초 제목")).toBeVisible();
  await page.locator(".baseline-picker summary").click();
  await page.getByRole("button", { name: /최초 공식 기준선/ }).click();
  await expect.poll(() => seen.has(reports[0].summaryFile + ".gz")).toBe(true);
});

test("narrow metric cards keep the state badge clear of the value", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".metric.active")).toBeVisible();
  for (const width of [390, 650, 850, 1450]) {
    await page.setViewportSize({ width, height: 900 });
    const collisions = await page.locator(".metric").evaluateAll((cards) =>
      cards
        .filter((card) => {
          const badge = card.querySelector(".badge")!.getBoundingClientRect(),
            value = card.querySelector(".metric-val")!.getBoundingClientRect();
          return badge.bottom > value.top && badge.left < value.right && badge.right > value.left;
        })
        .map((card) => card.getAttribute("data-metric")),
    );
    expect(collisions).toEqual([]);
  }
});
