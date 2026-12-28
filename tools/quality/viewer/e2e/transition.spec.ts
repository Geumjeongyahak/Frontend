import { expect, test } from "@playwright/test";
import fs from "node:fs";

test("late branch replies cannot replace a newer selection or an open overlay", async ({
  page,
}) => {
  const fixture = JSON.parse(fs.readFileSync("dashboard/public/data/snapshot.json", "utf8"));
  fixture.files = fixture.files.map(({ path, source }: { path: string; source: string }) => ({
    path,
    lines: source.split("\n").length - Number(source.endsWith("\n")),
  }));
  const branches = ["dev", "slow", "latest"].map((name, i) => {
    const commit = String(i + 1).repeat(40);
    return {
      name,
      status: "active",
      reports: [
        {
          id: commit,
          pr: i + 1,
          title: "긴제목" + "LONG_TITLE".repeat(20),
          commit,
          file: name + ".json",
          date: "2026-01-01T12:00:00Z",
        },
      ],
    };
  });
  let finishSlow!: () => void;
  const delay = new Promise<void>((resolve) => {
    finishSlow = resolve;
  });
  await page.route("**/data/**", async (route) => {
    const file = new URL(route.request().url()).pathname.split("/").pop();
    if (file === "index.json")
      return route.fulfill({ json: { schemaVersion: 1, mode: "analysis", branches } });
    const b = branches.find((x) => file === x.reports[0].file)!;
    if (b.name === "slow") await delay;
    await route.fulfill({
      json: {
        ...fixture,
        analysis: {
          ...fixture.analysis,
          mode: "analysis",
          branch: b.name,
          commit: b.reports[0].commit,
        },
      },
    });
  });
  await page.goto("/");
  const select = page.locator(".top-branch-select select");
  await expect(page.locator(".scope-meta")).toContainText("1111111");
  const pending = page.waitForRequest("**/slow.json");
  await select.selectOption("slow");
  await pending;
  const done = page.waitForResponse("**/slow.json");
  try {
    await select.selectOption("latest");
    await expect(page.locator(".scope-meta")).toContainText("3333333");
    await page.locator(".v1-run-details").click();
  } finally {
    finishSlow();
  }
  await done;
  await expect(page.locator(".v1-fullpage")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".scope-meta")).toContainText("3333333");
  for (const width of [390, 650, 850, 1450]) {
    await page.setViewportSize({ width, height: 900 });
    const title = page.locator(".v1-pr-body h4");
    await expect(title).toBeVisible();
    expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  }
});

test("reduced motion and keyboard context actions preserve graph and focus", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?demo=1");
  const chart = page.locator(".v1-chart");
  await chart.scrollIntoViewIfNeeded();
  await expect(chart).toHaveAttribute("role", "group");
  const trace = chart.locator(".v1-graph-trace");
  await expect
    .poll(async () => Number(await trace.getAttribute("width")))
    .toBe(await chart.evaluate((el) => (el as SVGSVGElement).viewBox.baseVal.width));
  const point = chart.locator(".v1-plot-point").last();
  await point.focus();
  await page.keyboard.press("Shift+F10");
  await expect(page.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(point).toBeFocused();
  await expect(page.getByRole("menu")).toHaveCount(0);
});

test("changing branch clears a period that excludes its reports", async ({ page }) => {
  await page.goto("/?demo=1");
  await page.getByLabel("그래프 조회 기간 선택").click();
  await page.locator(".history-period-fields input").first().fill("2039-01-01");
  await page.locator(".history-period-fields input").last().fill("2039-01-02");
  await page.getByRole("button", { name: "적용", exact: true }).click();
  await expect(page.locator(".v1-history .v1-empty")).toBeVisible();
  await page.getByRole("button", { name: "실제 검증 결과 보기" }).click();
  await expect(page.locator(".v1-plot-point").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "최근 20개" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
