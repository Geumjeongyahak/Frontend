import { test, expect } from "@playwright/test";
// Browser traffic for these tests is restricted to the local fixture server.
test.beforeEach(async ({ context }) => {
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
      ? route.continue()
      : route.abort("blockedbyclient");
  });
});
import fs from "node:fs";
const snapshot = JSON.parse(fs.readFileSync("dashboard/public/data/snapshot.json", "utf8"));
const metadata = JSON.parse(fs.readFileSync("dashboard/src/metrics.json", "utf8"));

test("all actual scopes, every metric and both coverage engines render recorded values", async ({
  page,
}) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (/same key|duplicate key|non-unique key/i.test(msg.text())) errors.push(msg.text());
  });
  await page.goto("/");
  await expect(page.locator(".metric")).toHaveCount(13);
  const result = await page.evaluate(
    async ({ scopes, metadata }) => {
      const failures: string[] = [];
      let count = 0,
        covers = 0;
      const wait = async (fn: () => boolean) => {
        for (let i = 0; i < 50; i++) {
          if (fn()) return true;
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
        }
        return false;
      };
      const el = (q: string) => document.querySelector<HTMLElement>(q);
      const click = (e: HTMLElement | null | undefined) => {
        if (e) e.click();
        return !!e;
      };
      const rounded = (n: number, k: string) =>
        new Intl.NumberFormat("ko-KR", {
          maximumFractionDigits: [
            "modularity",
            "density",
            "instability",
            "fnDensity",
            "classInstability",
            "coupling",
            "avgFanout",
          ].includes(k)
            ? 3
            : 2,
        }).format(n);
      const summary = (m: any, k: string) =>
        m.value == null ? "—" : rounded(m.value, k) + (metadata[k].unit || "");
      const assertMetric = (sc: any, k: string, m: any) => {
        const d = el("#detail"),
          actual = el(".v1-summary strong")?.textContent?.trim(),
          want = summary(m, k);
        if (actual !== want)
          failures.push(sc.id + "/" + k + " expected " + want + ", got " + actual);
        if (d?.querySelectorAll(".metric-diagnostic-grid").length !== 1)
          failures.push(sc.id + "/" + k + " duplicate or absent diagnostic");
        if (d?.querySelectorAll(".v1-history").length !== 1)
          failures.push(sc.id + "/" + k + " duplicate or absent history");
        if (m.status === "measured" && d?.querySelectorAll(".v1-variable-outline").length !== 1)
          failures.push(sc.id + "/" + k + " duplicate or absent variable outline");
        if (
          m.status === "measured" &&
          k !== "cycles" &&
          d?.querySelectorAll(".v1-numeric-math").length !== 1
        )
          failures.push(sc.id + "/" + k + " duplicate or absent numeric math");
        if (d?.querySelector(".katex-error")) failures.push(sc.id + "/" + k + " invalid math");
      };
      for (const sc of scopes) {
        const input = el("input[type=search]") as HTMLInputElement;
        const search =
          sc.kind === "root" ? "프로젝트 전체" : sc.path || sc.location?.path || sc.name;
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
        set.call(input, search);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        const selector = '[data-scope-id="' + CSS.escape(sc.id) + '"] .node-label';
        if (!(await wait(() => !!el(selector)))) {
          failures.push("Missing scope: " + sc.id);
          continue;
        }
        click(el(selector));
        if (!(await wait(() => el(".tree-row.selected")?.dataset.scopeId === sc.id))) {
          failures.push("Scope not selected " + sc.id);
          continue;
        }
        for (const [k, m] of Object.entries(sc.metrics)) {
          if (!click(el('.metric[data-metric="' + k + '"]'))) {
            failures.push("Missing metric " + sc.id + "/" + k);
            continue;
          }
          if (!(await wait(() => el("#detail")?.dataset.metric === k))) {
            failures.push("Metric not selected " + k);
            continue;
          }
          assertMetric(sc, k, m);
          count++;
          if (k === "coverage") {
            for (const provider of ["v8", "istanbul"])
              for (const kind of ["lines", "statements", "functions", "branches"]) {
                const names = ["라인", "구문", "함수", "분기"],
                  i = ["lines", "statements", "functions", "branches"].indexOf(kind);
                click(
                  [...document.querySelectorAll<HTMLElement>(".v1-coverage .segment button")].find(
                    (x) => x.textContent === (provider === "v8" ? "V8" : "Istanbul"),
                  ),
                );
                click(document.querySelectorAll<HTMLElement>(".v1-coverage-tiles button")[i]);
                await wait(
                  () =>
                    el(".v1-detail-title h2")?.textContent?.endsWith(names[i]) === true &&
                    el(".v1-coverage .segment button.active")?.textContent ===
                      (provider === "v8" ? "V8" : "Istanbul"),
                );
                assertMetric(sc, k, sc.coverage[provider][kind]);
                covers++;
              }
            click(
              [...document.querySelectorAll<HTMLElement>(".v1-coverage .segment button")].find(
                (x) => x.textContent === "V8",
              ),
            );
            click(document.querySelectorAll<HTMLElement>(".v1-coverage-tiles button")[0]);
            await wait(
              () =>
                el(".v1-detail-title h2")?.textContent?.endsWith("라인") === true &&
                el(".v1-coverage .segment button.active")?.textContent === "V8",
            );
          }
        }
      }
      return { count, covers, failures };
    },
    { scopes: snapshot.scopes, metadata },
  );
  expect(result.count).toBe(471);
  expect(result.covers).toBe(112);
  expect(result.failures).toEqual([]);
  expect(errors).toEqual([]);
});

test("restored comparison, distribution, grouped variables, and no nested vertical scrolling", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".metric[data-metric=ccMax]").click();
  await expect(page.locator(".metric-diagnostic-grid .gauge")).toBeVisible();
  await expect(page.locator(".component-distribution")).toContainText("32개");
  await expect(page.locator(".metric-components .rank-row").first()).toContainText("deepCase");
  await expect(page.locator(".v1-detail .info-ranges .info-range")).toHaveCount(3);
  await page.getByRole("button", { name: "최대 순환 복잡도 설명 및 기준" }).click();
  await expect(page.locator(".matrix-ref-scope")).toContainText("프로젝트");
  await expect(page.locator(".v1-fullpage .info-ranges")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".v1-fullpage")).toHaveCount(0);
  await page.locator(".metric[data-metric=coverage]").click();
  const volume = page.locator(".ev-variable").filter({ hasText: "전체 측정 대상" });
  await volume.locator("summary").first().click();
  await expect(volume).toHaveAttribute("open", "");
  const group = volume
    .locator(".ev-nested")
    .filter({ has: page.locator("summary").filter({ hasText: "duplicate-b.ts" }) });
  await group.locator("summary").first().click();
  await expect(group.locator(".v1-evidence-row-action")).toHaveCount(20);
  await group.getByRole("button", { name: /20개 더 보기/ }).click();
  await expect(group.locator(".v1-evidence-row-action")).toHaveCount(22);
  const scrolls = await page
    .locator(".v1-variable-outline .ev-body,.metric-components .component-list")
    .evaluateAll((els) =>
      els
        .filter(
          (e) =>
            e.getClientRects().length &&
            ["auto", "scroll"].includes(getComputedStyle(e).overflowY) &&
            e.scrollHeight > e.clientHeight + 1,
        )
        .map((e) => e.className),
    );
  expect(scrolls).toEqual([]);
});

test("Sonar duplicate group retains peer beyond file scope and actual line ranges", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('[data-scope-id="file:src/duplicate-a.ts"] .node-label').click();
  await page.locator(".metric[data-metric=dup]").click();
  await page.locator(".v1-evidence-list .v1-duplicate-row").click();
  const boxes = page.locator(".v1-duplicate-page .v1-relation-source-box");
  await expect(boxes).toHaveCount(2);
  await expect(boxes.nth(0)).toHaveAttribute("data-path", "src/duplicate-a.ts");
  await expect(boxes.nth(1)).toHaveAttribute("data-path", "src/duplicate-b.ts");
  await expect(boxes.nth(0).locator(".v1-code-line.highlighted")).toHaveCount(24);
  await expect(boxes.nth(1).locator(".v1-code-line.highlighted")).toHaveCount(24);
  await page.keyboard.press("Escape");
  await expect(page.locator(".scope h1")).toContainText("duplicate-a.ts");
});

test("baseline outside range and historical fallback restore the latest scope/metric", async ({
  page,
}) => {
  const earlier = structuredClone(snapshot),
    latest = structuredClone(snapshot);
  const fn = latest.scopes.find((s: any) => s.name === "deepCase");
  earlier.scopes = earlier.scopes.filter((s: any) => s.id !== fn.id);
  earlier.functions = earlier.functions.filter((s: any) => s.id !== fn.id);
  await page.route("**/data/index.json", (r) =>
    r.fulfill({
      json: {
        schemaVersion: 1,
        mode: "verification",
        branches: [
          {
            name: "dev",
            status: "active",
            reports: Array.from({ length: 22 }, (_, i) => ({
              id: "r" + i,
              pr: i + 1,
              title: "UI test report " + i,
              commit: "test" + i,
              date: new Date(Date.UTC(2026, 11, i + 1)).toISOString(),
              file: i === 0 ? "earlier.json" : "latest.json",
            })),
          },
        ],
      },
    }),
  );
  await page.route("**/data/earlier.json", (r) => r.fulfill({ json: earlier }));
  await page.route("**/data/latest.json", (r) => r.fulfill({ json: latest }));
  await page.goto("/");
  await page.getByRole("searchbox").fill("deepCase");
  await page.locator(".tree-row.kind-fn .node-label").click();
  await page.locator(".metric[data-metric=cog]").click();
  await page.getByLabel("비교 기준 선택").click();
  await page.getByLabel("기준선 PR 검색").fill("PR #1 UI test report 0");
  await page.locator(".baseline-option").filter({ hasText: "UI test report 0" }).click();
  await expect(page.locator(".history-outside")).toContainText("조회 범위 밖");
  await page.getByRole("button", { name: "최근 50개", exact: true }).click();
  await expect(page.locator('.v1-plot-point[aria-label^="PR #1 "]')).toContainText("함수 없음");
  await page.locator('.v1-plot-point[aria-label^="PR #1 "]').click();
  await page.getByRole("button", { name: "이 시점의 지표 보기" }).click();
  await expect(page.locator(".scope h1")).toContainText("cases.ts");
  await page.getByRole("button", { name: "최신 분석으로 돌아가기" }).click();
  await expect(page.locator(".scope h1")).toContainText("deepCase");
  await expect(page.locator("#detail")).toHaveAttribute("data-metric", "cog");
  await expect(page.locator('[data-scope-id="' + fn.id + '"]').first()).toBeVisible();
});
