import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import { summarize } from "../scripts/prepare-history.mjs";

async function servePolicies(page: Page, missing = false) {
  const snapshot = JSON.parse(fs.readFileSync("dashboard/public/data/snapshot.json", "utf8"));
  snapshot.files = snapshot.files.map(({ path, source }: { path: string; source: string }) => ({
    path,
    lines: source.split("\n").length - Number(source.endsWith("\n")),
  }));
  snapshot.scopes.find((s: { id: string }) => s.id === "root").metrics.ccMax.value = 13;
  const data = new Map<string, unknown>();
  const reports = [5, 15].map((target, i) => {
    const commit = String(i + 1).repeat(40);
    const policy = missing
      ? undefined
      : {
          id: "targets-" + i,
          targets: { ccMax: { target, warn: target + 2, direction: "low" } },
          formulas: {},
        };
    const report = {
      ...snapshot,
      analysis: { ...snapshot.analysis, mode: "analysis", branch: "dev", commit, policy },
    };
    const file = commit + ".json",
      summaryFile = commit + ".summary.json";
    data.set(file, report);
    data.set(summaryFile, summarize(report));
    return {
      id: commit,
      commit,
      pr: i + 1,
      title: "policy " + i,
      date: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
      file,
      summaryFile,
    };
  });
  data.set("index.json", {
    schemaVersion: 1,
    mode: "analysis",
    branches: [{ name: "dev", status: "active", reports }],
  });
  await page.route("**/data/**", (route) =>
    route.fulfill({ json: data.get(new URL(route.request().url()).pathname.slice(6)) }),
  );
  await page.goto("/");
}

test("recorded policy applies per PR, current goals re-evaluate the same measurements", async ({
  page,
}) => {
  await servePolicies(page);
  const active = page.locator(".metric.active"),
    point = page.locator(".v1-plot-point").first();
  await expect(active.locator(".metric-val")).toHaveText("13");
  await expect(active.locator(".metric-val")).toHaveClass(/good/);
  await expect(active).toContainText("목표 ≤ 15");
  await expect(page.locator(".v1-summary")).toContainText("≤ 15");
  await expect(page.locator(".v1-policy")).toContainText("≤ 15");
  await expect(page.locator(".gauge")).toHaveAttribute("aria-label", /≤ 15/);
  await expect(point.locator("circle").first()).toHaveAttribute("fill", "#ef8585");
  await point.click();
  const preview = page.locator(".v1-pr-value strong");
  await expect(preview).toHaveClass(/bad/);
  await expect(page.locator(".v1-goal-label")).toHaveText("목표 ≤ 5");
  await page.getByRole("button", { name: "현재 목표로 보기" }).click();
  await expect(active.locator(".metric-val")).toHaveText("13");
  await expect(active.locator(".metric-val")).toHaveClass(/warn/);
  await expect(active).toContainText("목표 ≤ 10");
  await expect(page.locator(".v1-policy")).toContainText("≤ 10");
  await expect(page.locator(".gauge")).toHaveAttribute("aria-label", /≤ 10/);
  await expect(preview).toHaveClass(/warn/);
  await expect(page.locator(".v1-goal-label")).toHaveText("목표 ≤ 10");
  await expect(point.locator("circle").first()).toHaveAttribute("fill", "#e7b75f");
  await page.getByRole("button", { name: "측정 당시 기준" }).click();
  await expect(active.locator(".metric-val")).toHaveClass(/good/);
  await expect(preview).toHaveClass(/bad/);
});

test("missing policy keeps reported values neutral until current goals are requested", async ({
  page,
}) => {
  await servePolicies(page, true);
  const active = page.locator(".metric.active");
  await expect(active).toContainText("당시 기준 미확인");
  await expect(active.locator(".metric-val")).toHaveClass(/neutral/);
  await expect(page.locator(".gauge")).toHaveCount(0);
  await page.getByRole("button", { name: "현재 목표로 보기" }).click();
  await expect(active.locator(".metric-val")).toHaveClass(/warn/);
  await expect(page.locator(".gauge")).toHaveCount(1);
});
