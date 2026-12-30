import { test, expect } from "@playwright/test";

const sha = "a".repeat(40);
const fixture = {
  available: true,
  buildCommit: sha,
  baseline: sha,
  inventoryCommit: sha,
  pr: 42,
  structure: {
    available: true,
    businesses: [
      {
        id: "B02",
        status: "planned",
        legacy: ["api/lesson/test.ts"],
        targets: ["src/entities/lesson"],
        actual: [],
      },
    ],
  },
  businesses: [{ id: "B02", name: "시간표", role: "관리자", sources: ["api/lesson/test.ts"] }],
  routes: [
    {
      id: "R01",
      url: "/admin",
      file: "app/admin/page.tsx",
      businessIds: ["B02"],
      scenarioIds: ["B02-normal"],
    },
  ],
  scenarios: ["NOT RUN", "FAIL", "PASS", "N/A"].map((status, i) => ({
    id: i ? "S" + i : "B02-normal",
    businessId: "B02",
    role: "관리자",
    level: "browser",
    expected: "시간표 표시",
    status,
    reason: "격리 환경",
    resumeWhen: "합성 계정 복원",
    evidence: i === 2 ? { commit: sha, paths: ["docs/migration/evidence.md"] } : null,
  })),
};

test.beforeEach(async ({ context }) => {
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (!["127.0.0.1", "localhost"].includes(url.hostname)) return route.abort("blockedbyclient");
    if (url.pathname.includes("virtual:migration-data"))
      return route.fulfill({
        contentType: "application/javascript",
        body: "export default " + JSON.stringify(fixture),
      });
    return route.continue();
  });
});

test("separate build snapshot, filters, details and return", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "분석 정보", exact: true }).click();
  await page.getByRole("button", { name: "마이그레이션 검증 보기" }).click();
  await expect(page.getByRole("heading", { name: "마이그레이션 검증" })).toBeVisible();
  await expect(
    page.getByText("선택한 공식 측정점의 검사 결과와 별도로 표시합니다.", { exact: false }),
  ).toBeVisible();
  await expect(page.locator(".migration-scenarios details")).toHaveCount(4);
  const structure = page.getByRole("region", { name: "구조 이관 현황" });
  await structure.getByLabel("구조 업무").selectOption("B02");
  await structure.locator("summary").click();
  await expect(structure.getByText("src/entities/lesson")).toBeVisible();
  await expect(structure.getByText("미기록")).toBeVisible();
  await page.getByLabel("업무", { exact: true }).selectOption("B02");
  await page.getByLabel("역할", { exact: true }).selectOption("관리자");
  await page.getByLabel("상태", { exact: true }).selectOption("PASS");
  await expect(page.locator(".migration-scenarios details")).toHaveCount(1);
  await page.locator(".migration-scenarios summary").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("합성 계정 복원")).toBeVisible();
  await expect(page.getByRole("link", { name: "docs/migration/evidence.md" })).toHaveAttribute(
    "href",
    /\/blob\/a{40}\/docs\/migration\/evidence.md/,
  );
  await page.getByLabel("시나리오 검색").fill("없는 검색어");
  await expect(page.getByText("조건에 맞는 시나리오가 없습니다.")).toBeVisible();
  await page.getByRole("button", { name: "필터 초기화" }).click();
  await expect(page.locator(".migration-scenarios details")).toHaveCount(4);
  await page.getByRole("button", { name: "뒤로" }).click();
  await expect(page.getByRole("heading", { name: "분석 정보" })).toBeVisible();
});

test("mobile view and keyboard controls", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/");
  await page.getByRole("button", { name: "분석 정보", exact: true }).click();
  await page.getByRole("button", { name: "마이그레이션 검증 보기" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "마이그레이션 검증" })).toBeVisible();
  await expect(page.getByLabel("시나리오 검색")).toBeVisible();
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(fits).toBeTruthy();
});

test("unavailable matrix is reported", async ({ page, context }) => {
  await context.route("**/*virtual:migration-data*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "export default " + JSON.stringify({ ...fixture, available: false }),
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "분석 정보", exact: true }).click();
  await page.getByRole("button", { name: "마이그레이션 검증 보기" }).click();
  await expect(page.getByText("검증 매트릭스가 없거나 형식을 확인할 수 없습니다.")).toBeVisible();
});
