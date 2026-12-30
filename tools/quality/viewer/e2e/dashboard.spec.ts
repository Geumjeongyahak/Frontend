import { test, expect, type Page, type Request } from "@playwright/test";
// Browser traffic for these tests is restricted to the local fixture server.
test.beforeEach(async ({ context }) => {
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
      ? route.continue()
      : route.abort("blockedbyclient");
  });
});

async function expectDashboardHeading(page: Page, url: string) {
  const diagnostics: string[] = [];
  const safePath = (address: string) => {
    try {
      const parsed = new URL(address);
      return ["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname)
        ? parsed.pathname.slice(0, 200)
        : "<external>";
    } catch {
      return "<invalid URL>";
    }
  };
  const onError = (error: Error) =>
    diagnostics.push(
      "pageerror: " + error.message.replace(/https?:\/\/[^\s)]+/g, safePath).slice(0, 300),
    );
  const onFailed = (request: Request) =>
    diagnostics.push("requestfailed: " + safePath(request.url()));
  const onResponse = (response: import("@playwright/test").Response) => {
    if (response.status() >= 400)
      diagnostics.push("HTTP " + response.status() + " " + safePath(response.url()));
  };
  page.on("pageerror", onError);
  page.on("requestfailed", onFailed);
  page.on("response", onResponse);
  try {
    await page.goto(url);
    await expect(page.getByRole("heading", { name: "프로젝트 전체" })).toBeVisible({
      timeout: 15000,
    });
  } catch (error) {
    const body = await page
      .locator("body")
      .innerText()
      .catch(() => "<unavailable>");
    throw new Error(
      "Dashboard startup: " +
        JSON.stringify({ body: body.slice(0, 1000), diagnostics: diagnostics.slice(0, 20) }),
      { cause: error },
    );
  } finally {
    page.off("pageerror", onError);
    page.off("requestfailed", onFailed);
    page.off("response", onResponse);
  }
}

import fs from "node:fs";
const snapshot = JSON.parse(fs.readFileSync("dashboard/public/data/snapshot.json", "utf8"));
test("actual JSON cards and 31-metric matrix; definition navigation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const completed = new Map<string, Request>();
  let started = new WeakSet<Request>();
  // Vite can reload the page while optimizing dependencies on its first start.
  // A previous document's requests may finish after the new navigation.
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) {
      completed.clear();
      started = new WeakSet<Request>();
    }
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      url.pathname.startsWith("/data/") &&
      url.pathname.endsWith(".json") &&
      request.frame() === page.mainFrame()
    ) {
      started.add(request);
    }
  });
  page.on("requestfinished", (request) => {
    const url = new URL(request.url());
    if (started.has(request)) {
      completed.set(url.pathname, request);
    }
  });
  await expectDashboardHeading(page, "/");
  // The first Vite page may compile modules on a cold CI runner. Wait for the
  // rendered result before checking the requests already consumed by the app.
  // Use the fixture as the expected report list even if Chromium discards response bodies.
  const manifest = JSON.parse(fs.readFileSync("dashboard/public/data/index.json", "utf8")) as {
    branches: { reports: { file: string }[] }[];
  };
  const files = new Set([
    "index.json",
    ...manifest.branches.flatMap((branch) => branch.reports.map((r) => r.file)),
  ]);
  for (const file of files) {
    await expect
      .poll(() => completed.has("/data/" + file), { message: file + " 응답 완료" })
      .toBe(true);
    // requestfinished is emitted only after the body has been downloaded.
    const response = await completed.get("/data/" + file)!.response();
    expect(response, file + " 응답").not.toBeNull();
    if (!response) throw Error("보고서 응답 없음: " + file);
    expect(response.ok(), file + " 응답 상태").toBeTruthy();
  }
  await expect(page.locator(".metric")).toHaveCount(13);
  await expect(page.locator(".metric").filter({ hasText: "최대 인지 복잡도" })).toContainText("21");
  await expect(page.locator(".metric").filter({ hasText: "코드 중복률" })).toContainText("28.2");
  await expect(page.locator(".metric").filter({ hasText: "타입 오류" })).toContainText("1");
  await expect(page.getByText("실제 검사 · 검증용")).toBeVisible();
  await page.screenshot({ path: "test-results/dashboard.png" });
  await page.getByRole("button", { name: "▦ 범위별 지표" }).click();
  await expect(page.getByRole("heading", { name: "범위별 제공 지표" })).toBeVisible();
  await expect(page.locator(".v1-matrix tbody tr:not(.v1-matrix-group)")).toHaveCount(31);
  await page.getByRole("button", { name: "최대 순환 복잡도 지표 설명", exact: true }).click();
  await expect(page.getByRole("heading", { name: "측정 정의 및 출처" })).toBeVisible();
  await page.getByRole("button", { name: "뒤로", exact: true }).click();
  await expect(page.getByRole("heading", { name: "범위별 제공 지표" })).toBeVisible();
  await page.getByRole("button", { name: "뒤로", exact: true }).click();
  expect(errors).toEqual([]);
});
test("function tree, real issue evidence and file source detail", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("searchbox").fill("deepCase");
  await page
    .locator(".tree")
    .getByRole("button", { name: /deepCase\(\)/ })
    .click();
  await expect(page.getByRole("heading", { name: /deepCase\(\)/ })).toBeVisible();
  await expect(page.locator(".metric")).toHaveCount(7);
  await expect(page.locator(".metric.active")).toHaveAttribute("data-metric", "cc");
  await page.locator(".metric").filter({ hasText: "인지 복잡도" }).click();
  await expect(page.locator(".v1-detail-title")).toContainText("인지 복잡도");
  await expect(page.locator(".v1-summary strong")).toHaveText("21");
  await expect(
    page.getByRole("heading", { name: "SonarQube 실제 이슈의 세부 증가분" }),
  ).toBeVisible();
  await page.locator(".v1-flow-row").first().click();
  await expect(page.locator(".v1-source-code")).toBeVisible();
  await expect(page.locator(".v1-code-line.highlighted")).toHaveCount(1);
  await expect(page.locator(".v1-code-line.highlighted")).toContainText("if (a > 0)");
  await page.screenshot({ path: "test-results/source.png" });
  await page.getByRole("button", { name: "뒤로", exact: true }).click();
  await expect(page.locator(".v1-detail-title")).toContainText("인지 복잡도");
});
test("coverage provider and kind switch; actual counts", async ({ page }) => {
  await page.goto("/");
  await page.locator(".metric").filter({ hasText: "커버리지 · 라인" }).click();
  await expect(page.locator(".v1-summary strong")).toContainText("5.71");
  await page.getByRole("button", { name: "Istanbul", exact: true }).click();
  await page.getByRole("button", { name: /분기 커버리지/ }).click();
  await expect(page.locator(".v1-detail-title")).toContainText("분기");
  await expect(page.locator(".v1-summary strong")).toContainText("9.09");
  await expect(page.locator(".v1-result")).toContainText("4 / 44");
  await page.screenshot({ path: "test-results/coverage.png" });
});
test("failed metric is not displayed as zero", async ({ page }) => {
  await page.route("**/data/snapshot.json", async (route) => {
    const x = structuredClone(snapshot);
    x.analysis.tools.sonar = { status: "failed", reason: "Test-only failure injection" };
    for (const sc of x.scopes)
      if (sc.metrics.dup)
        sc.metrics.dup = {
          ...sc.metrics.dup,
          value: null,
          status: "not_measured",
          reason: "Test-only failure injection",
          inputs: {},
          evidence: [],
        };
    await route.fulfill({ json: x });
  });
  await page.goto("/");
  await expect(page.getByText("부분 측정", { exact: true })).toBeVisible();
  await expect(page.locator(".metric").filter({ hasText: "코드 중복률" })).toContainText("미측정");
  await expect(page.locator(".metric").filter({ hasText: "최대 인지 복잡도" })).toContainText("21");
});
test("history preview does not navigate; explicit button navigates; baseline persists", async ({
  page,
}) => {
  const fixture = structuredClone(snapshot);
  fixture.analysis.branch = "dev";
  await page.route("**/data/index.json", (r) =>
    r.fulfill({
      json: {
        schemaVersion: 1,
        mode: "verification",
        branches: [
          {
            name: "dev",
            status: "active",
            reports: [
              {
                id: "first",
                pr: 1,
                title: "UI test only first",
                commit: "aaa1111",
                date: "2026-12-20T01:00:00Z",
                file: "first.json",
              },
              {
                id: "second",
                pr: 2,
                title: "UI test only second",
                commit: "bbb2222",
                date: "2026-12-20T03:00:00Z",
                file: "second.json",
              },
            ],
          },
        ],
      },
    }),
  );
  await page.route("**/data/first.json", (r) =>
    r.fulfill({ json: { ...fixture, analysis: { ...fixture.analysis, commit: "aaa1111" } } }),
  );
  await page.route("**/data/second.json", (r) =>
    r.fulfill({ json: { ...fixture, analysis: { ...fixture.analysis, commit: "bbb2222" } } }),
  );
  await page.goto("/");
  await expect(page.locator(".scope-meta")).toContainText("bbb2222");
  await page.locator(".v1-plot-point").first().click();
  await expect(page.locator(".v1-pr-card")).toContainText("UI test only first");
  await expect(page.locator(".scope-meta")).toContainText("bbb2222");
  await page.getByRole("button", { name: "이 시점의 지표 보기" }).click();
  await expect(page.locator(".scope-meta")).toContainText("aaa1111");
  await page.getByLabel("비교 기준 선택").click();
  await page.locator(".baseline-option").filter({ hasText: "UI test only second" }).click();
  await expect(page.getByLabel("비교 기준 선택")).toContainText("PR #2");
  await page.getByRole("button", { name: "해제", exact: true }).click();
  await expect(page.getByLabel("비교 기준 선택")).toContainText("직전 PR");
});

test("restored formula symbol explanations and SVG scroll return in both views", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".metric").filter({ hasText: "코드 중복률" }).click();
  const legend = page.locator(".v1-detail .v1-formula-defs");
  await expect(legend.locator(".formula-def")).toHaveCount(4);
  await expect(legend).toContainText("파일의 중복 줄 수");
  await expect(legend).toContainText("파일의 전체 물리적 줄 수");
  await expect(page.locator(".v1-floating svg path")).toHaveAttribute("d", "M12 19V5m-6 6 6-6 6 6");
  await page.getByRole("button", { name: "코드 중복률 설명 및 기준" }).click();
  await expect(page.locator(".v1-fullpage .v1-formula-defs")).toContainText("파일의 중복 줄 수");
  await expect(page.locator(".v1-fullpage .v1-formula-defs .formula-def")).toHaveCount(4);
  await page.getByRole("button", { name: "뒤로", exact: true }).click();
  await expect(page.locator(".v1-pr-combined-label")).toContainText("코드 중복률 · 이전 분석 없음");
  await expect(page.locator(".v1-history-note-region")).not.toHaveClass(/has-note/);
});
test("demo branch is explicitly isolated and provides multiple same-day PRs", async ({ page }) => {
  await page.goto("/?demo=1");
  await expect(page.getByText("목데이터 · UI 검증용")).toBeVisible();
  await expect(page.locator(".v1-plot-point")).toHaveCount(20);
  await expect(page.locator('.v1-plot-point[aria-label^="PR #141 "]')).toBeVisible();
  await expect(page.locator('.v1-plot-point[aria-label^="PR #142 "]')).toBeVisible();
  await page.locator('.v1-plot-point[aria-label^="PR #128 "]').click();
  await expect(page.locator(".v1-pr-card")).toContainText("결제 검증 로직 개선");
  await page.getByRole("button", { name: "이 시점의 지표 보기" }).click();
  await expect(page.locator(".scope-meta")).toContainText("demo002");
  await page.getByRole("button", { name: "실제 검증 결과 보기" }).click();
  await expect(page.getByText("실제 검사 · 검증용")).toBeVisible();
  await expect(page.locator(".v1-plot-point")).toHaveCount(1);
});

test("tree full row toggles one level and selects; arrows only toggle; search reveals ancestors", async ({
  page,
}) => {
  await page.goto("/");
  const label = (name: string) =>
    page.locator(".tree .node-label").filter({ has: page.getByText(name, { exact: true }) });
  const row = (name: string) => label(name).locator("..");
  const first = page.locator(".metric").first();
  const checkFirst = async (key: string) => {
    await expect(first).toHaveAttribute("data-metric", key);
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator('.metric[aria-pressed="true"]')).toHaveCount(1);
  };
  await checkFirst("ccMax");
  await page.locator(".metric[data-metric=cycles]").click();
  await expect(label("src")).toBeVisible();
  await label("src").click();
  await checkFirst("ccMax");
  await page.locator(".metric[data-metric=cycles]").click();
  await expect(label("a.ts")).toHaveCount(0);
  await expect(page.locator(".scope h1")).toContainText("src");
  await label("src").click();
  await expect(label("a.ts")).toBeVisible();
  await label("a.ts").click();
  await checkFirst("ccMax");
  await expect(label("a()")).toBeVisible();
  await expect(page.locator(".scope h1")).toContainText("a.ts");
  await row("a.ts").locator(".dot").click();
  await expect(label("a()")).toHaveCount(0);
  await label("a.ts").press("Enter");
  await expect(label("a()")).toBeVisible();
  // The chevron should not change the chosen scope.
  await row("src").locator(".toggle").click();
  await expect(label("a.ts")).toHaveCount(0);
  await expect(page.locator(".scope h1")).toContainText("a.ts");
  await row("src").locator(".toggle").click();
  await expect(label("a.ts")).toBeVisible();
  await expect(label("a()")).toHaveCount(0);
  // Root can also be toggled by its name.
  await page.locator(".tree-row.kind-root .node-label").click();
  await expect(label("src")).toHaveCount(0);
  await page.locator(".tree-row.kind-root .node-label").click();
  await expect(label("src")).toBeVisible();
  await expect(label("a.ts")).toHaveCount(0);
  // Searching for a function reveals the containing path on selection.
  await page.getByRole("searchbox").fill("deepCase");
  await label("deepCase()").click();
  await expect(page.getByRole("searchbox")).toHaveValue("");
  await expect(label("deepCase()")).toBeVisible();
  await expect(page.locator(".scope h1")).toContainText("deepCase()");
  await page.locator(".tree-collapse-all").click();
  await expect(page.locator(".tree .tree-row")).toHaveCount(1);
  await expect(page.locator(".tree-row.kind-root")).toHaveClass(/selected/);
});

test("original history popups, date context menus and selected metric label", async ({ page }) => {
  await page.goto("/?demo=1");
  const trigger = page.getByLabel("비교 기준 선택");
  const period = page.getByLabel("그래프 조회 기간 선택");
  await expect(page.locator(".v1-pr-combined-label")).toContainText("최대 순환 복잡도");
  const before = await period.boundingBox();
  await page.getByRole("button", { name: "최근 100개", exact: true }).click();
  const after = await period.boundingBox();
  expect(after!.x).toBe(before!.x);
  await trigger.click();
  await page.getByLabel("기준선 PR 검색").fill("#128");
  await expect(page.locator(".baseline-result-list .baseline-option")).toHaveCount(1);
  await page.locator(".baseline-result-list .baseline-option").click();
  await expect(trigger).toContainText("PR #128");
  await expect(page.locator(".baseline-picker")).not.toHaveAttribute("open", "");
  await period.click();
  await page.getByText("시작일", { exact: true }).locator("input").fill("2026-12-26");
  await page.getByText("종료일", { exact: true }).locator("input").fill("2026-12-20");
  await page.getByRole("button", { name: "적용", exact: true }).click();
  await expect(page.locator(".history-period-error")).toBeVisible();
  await page.getByText("종료일", { exact: true }).locator("input").fill("2026-12-26");
  await page.getByRole("button", { name: "적용", exact: true }).click();
  await expect(page.locator(".v1-plot-point")).toHaveCount(2);
  const date = page.getByRole("button", { name: "2026-12-26 · 2개 PR", exact: true });
  await date.click({ button: "right" });
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(page.getByRole("menuitem")).toHaveCount(2);
  await page.getByRole("menuitem").filter({ hasText: "PR #141" }).click();
  await expect(trigger).toContainText("PR #141");
  await date.click();
  await page.getByRole("menuitem").filter({ hasText: "PR #142" }).click();
  await expect(page.locator(".v1-pr-card")).toContainText("선택한 PR #142");
  await page.locator('.v1-plot-point[aria-label^="PR #141 "]').click({ button: "right" });
  await expect(page.getByRole("menuitem", { name: "기준선 해제" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "이 시점의 지표 보기" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await page.getByRole("button", { name: "최근 20개", exact: true }).click();
  await expect(page.locator(".v1-plot-point")).toHaveCount(20);
});

test("metric card and return button scroll through intermediate positions", async ({ page }) => {
  await page.goto("/?demo=1");
  const card = page.locator(".metric").filter({ hasText: "코드 중복률" });
  await card.scrollIntoViewIfNeeded();
  const pane = page.locator(".main");
  const read = () => pane.evaluate((e) => e.scrollTop);
  // Advance animation frames explicitly, independent of scheduling delays on busy runners.
  const now = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 10000));
  const start = await read();
  await card.click();
  await page.clock.runFor(170);
  const mid = await read();
  await page.clock.runFor(650);
  const end = await read();
  expect(mid).toBeGreaterThan(start);
  expect(end).toBeGreaterThan(mid + 10);
  const button = page.getByRole("button", { name: "지표 선택으로 돌아가기" });
  await button.click();
  await page.clock.runFor(170);
  const returnMid = await read();
  await page.clock.runFor(650);
  const returnEnd = await read();
  expect(returnMid).toBeLessThan(end);
  expect(returnEnd).toBeLessThan(returnMid - 10);
});

test("compact graph has a dedicated target-label gutter and animates the line", async ({
  page,
}) => {
  await page.goto("/?demo=1");
  await page.locator(".metric").filter({ hasText: "커버리지 · 라인" }).click();
  await page.waitForTimeout(850);
  const history = page.locator(".v1-history");
  await history.scrollIntoViewIfNeeded();
  const chart = page.locator(".v1-chart"),
    frame = page.locator(".v1-chart-frame"),
    scroll = page.locator(".v1-chart-scroll");
  await frame.scrollIntoViewIfNeeded();
  await expect(frame.locator(".v1-goal-label")).toHaveText("목표 ≥ 80%");
  const geometry = await frame.evaluate((el) => {
    const label = el.querySelector(".v1-goal-label")!,
      box = label.getBoundingClientRect(),
      viewport = el.querySelector(".v1-chart-scroll")!.getBoundingClientRect(),
      bounds = el.getBoundingClientRect();
    return {
      labelLeft: box.left,
      labelRight: box.right,
      end: viewport.right,
      right: bounds.right,
      height: el.querySelector(".v1-chart")!.getBoundingClientRect().height,
    };
  });
  expect(geometry.labelLeft).toBeGreaterThan(geometry.end);
  expect(geometry.labelRight).toBeLessThan(geometry.right);
  expect(geometry.height).toBeLessThanOrEqual(289);
  const trace = chart.locator(".v1-graph-trace");
  await page.locator(".main").evaluate((el) => el.scrollTo({ top: 0, behavior: "instant" }));
  await expect(trace).not.toHaveClass(/is-visible/);
  await expect(trace).toHaveAttribute("width", "0");
  await scroll.scrollIntoViewIfNeeded();
  await expect(trace).toHaveClass(/is-visible/);
  const full = await chart.evaluate((el) =>
    el instanceof SVGSVGElement ? el.viewBox.baseVal.width : -1,
  );
  await page.waitForTimeout(220);
  const partial = Number(await trace.getAttribute("width"));
  expect(partial).toBeGreaterThan(0);
  expect(partial).toBeLessThan(full);
  await expect.poll(async () => Number(await trace.getAttribute("width"))).toBe(full);
  await page.screenshot({ path: "test-results/history-refined.png" });
});

test("formula descriptions appear once and analysis limitations live in the run screen", async ({
  page,
}) => {
  await page.goto("/?demo=1");
  await page.locator(".metric").filter({ hasText: "커버리지 · 라인" }).click();
  await expect(page.locator(".v1-detail .v1-formula-defs .formula-def")).toHaveCount(3);
  await expect(page.locator(".v1-detail .v1-formula-note")).toHaveCount(0);
  await expect(
    page.locator(".v1-detail .v1-reference").filter({ hasText: "측정 정의 및 출처" }),
  ).toContainText("단순 평균하지 않습니다.");
  await expect(
    page.locator(".v1-detail .v1-reference").filter({ hasText: "측정 정의 및 출처" }),
  ).toContainText("측정 도구");
  await expect(page.getByRole("heading", { name: "입력 데이터 및 한계" })).toHaveCount(0);
  await page.getByRole("button", { name: "분석 정보", exact: true }).click();
  await expect(page.getByRole("heading", { name: "분석 범위 및 한계" })).toBeVisible();
  await expect(page.locator(".v1-analysis-limits")).toContainText(
    "정적 분석으로 확인된 관계만 집계합니다.",
  );
  await expect(page.locator(".v1-analysis-limits")).not.toContainText("Static calls/classes");
  await page.getByRole("button", { name: "뒤로", exact: true }).click();
  await page.getByRole("button", { name: "테스트 커버리지 · 라인 설명 및 기준" }).click();
  await expect(page.locator(".v1-fullpage .v1-formula-note")).toHaveCount(0);
  await expect(
    page.locator(".v1-fullpage .v1-reference:not(.v1-threshold-reference)"),
  ).toContainText("단순 평균하지 않습니다.");
});

test("evidence title or row opens matching source; file reveal and back preserve context", async ({
  page,
}) => {
  await page.goto("/?demo=1");
  await page.locator(".metric").filter({ hasText: "커버리지 · 라인" }).click();
  const row = page.locator(".v1-evidence-row-action").filter({ hasText: "src/a.ts" }).first();
  await page.waitForTimeout(750);
  await row.scrollIntoViewIfNeeded();
  const top = await page.locator(".main").evaluate((el) => el.scrollTop);
  // Click the label itself, not the chevron.
  await row.locator(".ev-entry-title").click();
  await expect(page.getByRole("heading", { name: "a.ts", exact: true })).toBeVisible();
  await expect(page.locator(".v1-source-page .inspector-summary")).toContainText("100%");
  await expect(page.getByText("src/a.ts", { exact: true }).first()).toBeVisible();
  await expect(page.locator(".v1-source-code")).toBeVisible();
  await expect(page.locator(".v1-source-page")).toHaveCSS("max-width", "none");
  await page.locator(".evidence-file-reveal summary").click();
  await expect(page.locator(".v1-source-code")).toHaveCount(0);
  await page.locator(".evidence-file-reveal summary").click();
  await expect(page.locator(".v1-source-code")).toBeVisible();
  await page.getByRole("button", { name: "뒤로", exact: true }).click();
  await expect(page.locator(".v1-detail-title")).toContainText("테스트 커버리지");
  await expect(row).toBeVisible();
  await expect
    .poll(async () => Math.abs((await page.locator(".main").evaluate((el) => el.scrollTop)) - top))
    .toBeLessThan(10);
  await page.screenshot({ path: "test-results/evidence-list-refined.png" });
  await row.click();
  await page.screenshot({ path: "test-results/evidence-source-refined.png" });
});

test("120 demo reports use fixed point spacing and horizontal history scrolling, without pagination", async ({
  page,
}) => {
  await page.goto("/?demo=1");
  const chart = page.locator(".v1-chart"),
    points = chart.locator(".v1-plot-point"),
    scroll = page.locator(".v1-chart-scroll");
  const history = page.locator(".v1-history");
  await expect(points).toHaveCount(20);
  await expect(history.locator(".v1-heading-row").first()).toContainText("20개 / 전체 120개 분석");
  const interval = () =>
    points.evaluateAll(
      (els) =>
        Number(els[1].querySelector("rect")!.getAttribute("x")) -
        Number(els[0].querySelector("rect")!.getAttribute("x")),
    );
  const initialInterval = await interval();
  expect(initialInterval).toBe(100);
  const period = page.getByLabel("그래프 조회 기간 선택");
  const periodBefore = await period.boundingBox(),
    scrollBefore = await scroll.boundingBox();
  for (const n of [50, 100]) {
    await page.getByRole("button", { name: "최근 " + n + "개", exact: true }).click();
    await expect(points).toHaveCount(n);
    await expect(history.locator(".v1-heading-row").first()).toContainText(
      n + "개 / 전체 120개 분석",
    );
    expect(await interval()).toBe(initialInterval);
    const geom = await scroll.evaluate((el) => ({
      left: el.scrollLeft,
      max: el.scrollWidth - el.clientWidth,
    }));
    expect(geom.left).toBeCloseTo(geom.max, 0);
    expect(geom.max).toBeGreaterThan(0);
  }
  expect((await scroll.boundingBox())!.width).toBeCloseTo(scrollBefore!.width, 0);
  expect((await chart.boundingBox())!.height).toBeCloseTo(288, 0);
  expect((await period.boundingBox())!.x).toBeCloseTo(periodBefore!.x, 0);
  await expect(page.getByRole("button", { name: "이전 구간", exact: true })).toHaveCount(0);
  const axis = page.locator(".v1-chart-axis"),
    axisBefore = await axis.boundingBox();
  await scroll.evaluate((el) => (el.scrollLeft = 0));
  await expect.poll(async () => await scroll.evaluate((el) => el.scrollLeft)).toBe(0);
  await expect(points.first()).toBeInViewport();
  expect((await axis.boundingBox())!.x).toBeCloseTo(axisBefore!.x, 0);
  await points.first().click();
  const selected = await points.first().getAttribute("aria-label");
  await page.getByRole("button", { name: "이 시점의 지표 보기" }).click();
  await expect(page.locator(".v1-pr-card")).toContainText(
    selected!.split(" ").slice(0, 2).join(" "),
  );
  await expect(points).toHaveCount(100);
  await page.getByRole("button", { name: "분석 정보", exact: true }).click();
  await expect(page.getByText("가상 이력은 검증용 시나리오 템플릿을 재사용합니다.")).toBeVisible();
  await page.getByRole("button", { name: "뒤로", exact: true }).click();
});

test("PR header remains geometrically stable when the detail button appears; note height eases", async ({
  page,
}) => {
  await page.goto("/?demo=1");
  const header = page.locator(".v1-pr-header"),
    nav = page.locator(".v1-pr-nav"),
    slot = page.locator(".v1-pr-actions");
  await header.scrollIntoViewIfNeeded();
  const baseline = page.getByLabel("비교 기준 선택");
  await baseline.click();
  await page.getByLabel("기준선 PR 검색").fill("#142");
  await page.locator(".baseline-result-list .baseline-option").click();
  const dims = async () =>
    Promise.all([header.boundingBox(), nav.boundingBox(), slot.boundingBox()]);
  const before = await dims();
  const note = page.locator(".v1-history-note-region");
  await expect(note).not.toHaveClass(/has-note/);
  await page.getByRole("button", { name: "이전 분석", exact: true }).click();
  await expect(page.getByRole("button", { name: "이 시점의 지표 보기" })).toBeVisible();
  const after = await dims();
  for (let i = 0; i < before.length; i++) {
    expect(after[i]!.height).toBeCloseTo(before[i]!.height, 0);
    expect(after[i]!.width).toBeCloseTo(before[i]!.width, 0);
    expect(after[i]!.x).toBeCloseTo(before[i]!.x, 0);
  }
  await expect(note).toHaveClass(/has-note/);
  await page.waitForTimeout(250);
  expect((await note.boundingBox())!.height).toBeGreaterThan(10);
  await page.getByRole("button", { name: "다음 분석", exact: true }).click();
  await expect(page.getByText("현재 조회 중", { exact: true })).toBeVisible();
  await expect(note).not.toHaveClass(/has-note/);
  await expect(note.locator(".v1-history-note")).toHaveCount(1);
  await expect.poll(async () => Math.round((await note.boundingBox())!.height)).toBe(0);
});

test("long source uses page scrolling and jumps to evidence under the sticky header", async ({
  page,
}) => {
  await page.goto("/?demo=1");
  await page.locator(".metric").filter({ hasText: "커버리지 · 라인" }).click();
  await page
    .locator(".v1-evidence-row-action")
    .filter({ hasText: "src/advanced/cases.ts" })
    .first()
    .click();
  const screen = page.locator(".v1-source-page"),
    code = screen.locator(".v1-source-code"),
    last = code.locator(".v1-code-line").last();
  await expect(code).toBeVisible();
  const geometry = await code.evaluate((el) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
    maxHeight: getComputedStyle(el).maxHeight,
    overflowY: getComputedStyle(el).overflowY,
  }));
  expect(geometry.maxHeight).toBe("none");
  expect(geometry.scrollHeight).toBe(geometry.clientHeight);
  expect(await screen.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(200);
  await screen.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect(last).toBeInViewport();
  expect(await code.evaluate((el) => el.scrollTop)).toBe(0);
  await screen.getByRole("button", { name: "시작 위치로 이동" }).click();
  await expect
    .poll(async () =>
      Math.abs(
        await screen.evaluate(
          (el) =>
            el.querySelector(".v1-code-line")!.getBoundingClientRect().top -
            el.querySelector("header")!.getBoundingClientRect().bottom -
            16,
        ),
      ),
    )
    .toBeLessThan(5);
  await screen.getByRole("button", { name: "뒤로", exact: true }).click();

  await page.goto("/");
  await page.getByRole("searchbox").fill("deepCase");
  await page
    .locator(".tree")
    .getByRole("button", { name: /deepCase\(\)/ })
    .click();
  await page.locator(".metric").filter({ hasText: "인지 복잡도" }).click();
  await page.locator(".v1-flow-row").first().click();
  const highlight = screen.locator(".v1-code-line.highlighted").first();
  await expect(highlight).toBeInViewport();
  await screen.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await screen.getByRole("button", { name: "근거 위치로 이동" }).click();
  await expect
    .poll(
      async () =>
        await highlight.evaluate(
          (el) =>
            el.getBoundingClientRect().top -
            el.closest(".v1-source-page")!.querySelector("header")!.getBoundingClientRect().bottom,
        ),
    )
    .toBeGreaterThanOrEqual(8);
  await expect(highlight).toBeInViewport();
});

test("SCC procedure, neutral group list and actual directed dependency graph are restored", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".metric[data-metric=cycles]").click();
  const detail = page.locator(".v1-detail"),
    scc = detail.locator(".cycle-graph-card");
  await expect(detail.getByRole("heading", { name: "측정 방식", exact: true })).toBeVisible();
  await expect(detail.locator(".cycle-step")).toHaveCount(4);
  await detail.locator(".v1-cycle-definition summary").click();
  await expect(detail.locator(".v1-cycle-definition .formula-def")).toHaveCount(6);
  await detail.locator(".v1-cycle-definition summary").click();
  await expect(detail.locator(".cycle-group")).toHaveCount(1);
  await expect(detail.locator(".cycle-group-label")).toHaveText("그룹 1");
  await expect(detail.locator(".cycle-group")).toHaveCSS("background-color", "rgb(25, 30, 34)");
  await expect(scc).toHaveCount(1);
  await expect(scc.locator(".cycle-graph-head")).toContainText("3개 파일 · 3개 그룹 내부 관계");
  const edges = () =>
    scc
      .locator(".cycle-edge")
      .evaluateAll((els) =>
        els.map((el) => [el.getAttribute("data-from"), el.getAttribute("data-to")]).sort(),
      );
  expect(await edges()).toEqual([
    ["src/a.ts", "src/b.ts"],
    ["src/b.ts", "src/c.ts"],
    ["src/c.ts", "src/a.ts"],
  ]);
  await expect(scc.locator(".node-circle")).toHaveCount(3);
  await expect(scc.locator(".node-outside")).toHaveCount(0);
  await expect(detail.locator(".v1-evidence-list .v1-evidence-row-action")).toHaveCount(3);
  await scc.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/cycle-graph-restored.png" });
  await page
    .locator(".tree .node-label")
    .filter({ has: page.getByText("a.ts", { exact: true }) })
    .click();
  await expect(page.locator(".scope h1")).toContainText("a.ts");
  await page.locator(".metric[data-metric=cycles]").click();
  await expect(scc.locator(".node-circle")).toHaveCount(1);
  await expect(scc.locator('[data-path="src/a.ts"] .node-circle')).toHaveCount(1);
  await expect(scc.locator(".node-outside")).toHaveCount(2);
  expect(await edges()).toEqual([
    ["src/a.ts", "src/b.ts"],
    ["src/b.ts", "src/c.ts"],
    ["src/c.ts", "src/a.ts"],
  ]);
  await detail.locator(".cycle-node").filter({ hasText: "b.ts" }).click();
  await expect(page.locator(".v1-source-page h1")).toHaveText("b.ts");
  await page.getByRole("button", { name: "뒤로", exact: true }).click();
  await expect(scc.locator(".node-outside")).toHaveCount(2);
  await page.goto("/?demo=1");
  await page.locator(".metric[data-metric=cycles]").click();
  await expect(detail.locator(".cycle-graph-empty")).toContainText("순환 그룹이 없습니다.");
  await expect(scc).toHaveCount(0);
  // Switching back to an older PR with a measured SCC also switches graph data.
  await page.locator('.v1-plot-point[aria-label^="PR #137 "]').click();
  await page.getByRole("button", { name: "이 시점의 지표 보기" }).click();
  await expect(scc).toHaveCount(1);
  expect(await edges()).toEqual([
    ["src/a.ts", "src/b.ts"],
    ["src/b.ts", "src/c.ts"],
    ["src/c.ts", "src/a.ts"],
  ]);
});

test("SCC graph represents self loops, mutual references, and excludes unrelated or duplicate edges", async ({
  page,
}) => {
  await page.route("**/data/snapshot.json", async (route) => {
    const x = structuredClone(snapshot),
      edge = (from: string, to: string) => ({
        from,
        to,
        kind: "import",
        location: { path: from, startLine: 1, endLine: 1 },
      });
    const links = [
      edge("src/a.ts", "src/a.ts"),
      edge("src/b.ts", "src/c.ts"),
      edge("src/c.ts", "src/b.ts"),
    ];
    x.graph.cycles = [["src/a.ts"], ["src/b.ts", "src/c.ts"]];
    x.graph.fileEdges = [...links, edge("src/b.ts", "src/a.ts"), edge("src/b.ts", "src/c.ts")];
    const root = x.scopes.find((s: any) => s.id === "root");
    root.metrics.cycles = {
      ...root.metrics.cycles,
      value: 2,
      inputs: { groups: x.graph.cycles },
      evidence: links,
    };
    await route.fulfill({ json: x });
  });
  await page.goto("/");
  await page.locator(".metric[data-metric=cycles]").click();
  const detail = page.locator(".v1-detail"),
    graphs = detail.locator(".cycle-graph-card");
  await expect(graphs).toHaveCount(2);
  await expect(detail.locator(".cycle-group").first().locator(".cycle-relation")).toHaveText("↻");
  await expect(detail.locator(".cycle-group").nth(1).locator(".cycle-relation")).toHaveText("↔");
  await expect(graphs.first().locator(".cycle-edge")).toHaveCount(1);
  await expect(graphs.first().locator(".cycle-edge")).toHaveAttribute("data-from", "src/a.ts");
  await expect(graphs.first().locator(".cycle-edge")).toHaveAttribute("data-to", "src/a.ts");
  await expect(graphs.nth(1).locator(".cycle-edge")).toHaveCount(2);
  const mutual = await graphs
    .nth(1)
    .locator(".cycle-edge")
    .evaluateAll((els) =>
      els.map((e) => [e.getAttribute("data-from"), e.getAttribute("data-to")]).sort(),
    );
  expect(mutual).toEqual([
    ["src/b.ts", "src/c.ts"],
    ["src/c.ts", "src/b.ts"],
  ]);
});

test("directed file evidence opens both collected originals side by side and restores the list", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".metric[data-metric=cycles]").click();
  const row = page
    .locator(".v1-relation-row")
    .filter({ hasText: "src/a.ts" })
    .filter({ hasText: "src/b.ts" })
    .first();
  await expect(row.getByRole("button")).toHaveCount(2);
  const trigger = row.getByRole("button", { name: "a.ts → b.ts 참조 코드 비교 보기" });
  await trigger.click();
  const screen = page.locator(".v1-relation-page"),
    from = screen.locator('.v1-relation-source-box[data-path="src/a.ts"]'),
    to = screen.locator('.v1-relation-source-box[data-path="src/b.ts"]');
  await expect(screen.getByRole("heading", { name: "a.ts → b.ts", exact: true })).toBeVisible();
  await expect(screen.locator(".source-pair .v1-source-code")).toHaveCount(2);
  const boxes = await Promise.all([from.boundingBox(), to.boundingBox()]);
  expect(Math.abs(boxes[0]!.y - boxes[1]!.y)).toBeLessThan(2);
  expect(boxes[1]!.x).toBeGreaterThan(boxes[0]!.x + boxes[0]!.width);
  const fromSource = snapshot.files
    .find((f: any) => f.path === "src/a.ts")
    .source.trimEnd()
    .split(/\r?\n/);
  const toSource = snapshot.files
    .find((f: any) => f.path === "src/b.ts")
    .source.trimEnd()
    .split(/\r?\n/);
  expect(await from.locator("code").allTextContents()).toEqual(fromSource);
  expect(await to.locator("code").allTextContents()).toEqual(toSource);
  await expect(from.locator(".v1-code-line.highlighted")).toHaveCount(1);
  await expect(from.locator(".v1-code-line.highlighted")).toHaveAttribute("data-line", "1");
  await expect(to.locator(".v1-code-line.highlighted")).toHaveCount(0);
  await expect(to).toContainText("선언 위치 미수집");
  await page.screenshot({ path: "test-results/relation-compare.png" });
  await screen.locator(".evidence-group-reveal summary").click();
  await expect(screen.locator(".source-pair")).toHaveCount(0);
  await screen.locator(".evidence-group-reveal summary").click();
  await expect(screen.locator(".v1-source-code")).toHaveCount(2);
  await screen.getByRole("button", { name: "뒤로", exact: true }).click();
  await expect(trigger).toBeFocused();
  await row.getByRole("button", { name: "a.ts → b.ts 대상 코드 비교 보기" }).click();
  await expect(from.locator(".v1-source-code")).toBeVisible();
  await expect(to.locator(".v1-source-code")).toBeVisible();
});

test("function and class relations show exact call and declaration locations without duplicating a same-file source", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("searchbox").fill("a()");
  await page
    .locator(".tree .node-label")
    .filter({ has: page.getByText("a()", { exact: true }) })
    .click();
  await page.locator(".metric").filter({ hasText: "함수 팬아웃" }).click();
  await page
    .locator(".v1-relation-row")
    .getByRole("button", { name: "a() → b() 참조 코드 비교 보기" })
    .click();
  const screen = page.locator(".v1-relation-page");
  await expect(screen.locator(".source-pair .v1-source-code")).toHaveCount(2);
  await expect(screen.locator('[data-path="src/a.ts"] .reference')).toHaveAttribute(
    "data-line",
    "2",
  );
  await expect(screen.locator('[data-path="src/b.ts"] .declaration')).toHaveAttribute(
    "data-line",
    "2",
  );
  await screen.getByRole("button", { name: "뒤로", exact: true }).click();
  await page.getByRole("searchbox").fill("left()");
  await page
    .locator(".tree .node-label")
    .filter({ has: page.getByText("left()", { exact: true }) })
    .click();
  await page.locator(".metric").filter({ hasText: "함수 팬아웃" }).click();
  await page
    .locator(".v1-relation-row")
    .getByRole("button", { name: "left() → right() 참조 코드 비교 보기" })
    .click();
  await expect(screen.locator(".source-pair.one .v1-source-code")).toHaveCount(1);
  await expect(screen.locator(".v1-code-line.reference")).toHaveAttribute("data-line", "46");
  await expect(screen.locator(".v1-code-line.declaration")).toHaveAttribute("data-line", "47");
  await expect(screen.locator(".v1-source-code")).toHaveCSS("max-height", "none");
  await screen.getByRole("button", { name: "뒤로", exact: true }).click();
  await page.getByRole("searchbox").fill("Derived");
  await page
    .locator(".tree .node-label")
    .filter({ has: page.getByText("Derived", { exact: true }) })
    .click();
  await page.locator(".metric").filter({ hasText: "클래스 팬아웃" }).click();
  await page
    .locator(".v1-relation-row")
    .getByRole("button", { name: "Derived → Base 참조 코드 비교 보기" })
    .click();
  await expect(screen.locator(".source-pair.one .v1-source-code")).toHaveCount(1);
  await expect(screen.locator(".v1-code-line.reference")).toHaveAttribute("data-line", "43");
  await expect(screen.locator(".v1-code-line.declaration")).toHaveAttribute("data-line", "41");
});

test("source location labels consistently use Line and Lines in evidence and detail pages", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".metric[data-metric=cycles]").click();
  const edge = page
    .locator(".v1-relation-row")
    .filter({ hasText: "src/a.ts" })
    .filter({ hasText: "src/b.ts" })
    .first();
  await expect(edge).toContainText("Line 1");
  await edge.getByRole("button", { name: "a.ts → b.ts 참조 코드 비교 보기" }).click();
  await expect(page.locator(".v1-relation-page .inspector-facts")).toContainText("Line 1");
  await page.getByRole("button", { name: "뒤로", exact: true }).click();
  await page.locator(".metric").filter({ hasText: "코드 중복률" }).click();
  const row = page
    .locator(".v1-evidence-row-action")
    .filter({ hasText: "src/duplicate-a.ts" })
    .first();
  await expect(row).toContainText("Lines 1–24");
  await row.click();
  await expect(page.locator(".v1-source-page .inspector-facts")).toContainText("Lines 1–24");
  await expect(page.locator(".v1-duplicate-page .v1-relation-source-box")).toHaveCount(2);
  await expect(page.locator(".v1-duplicate-page .evidence-file-range")).toHaveText([
    /Lines 1–24/,
    /Lines 1–24/,
  ]);
});
