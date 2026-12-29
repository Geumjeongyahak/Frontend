import { test, expect } from "@playwright/test";

test("renders build-time checkout checks and recorded baselines", async ({ page, context }) => {
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return url.hostname === "127.0.0.1" ? route.continue() : route.abort();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "분석 정보", exact: true }).click();
  await page.getByRole("button", { name: "마이그레이션 검증 보기" }).click();
  const section = page.getByRole("region", { name: "빌드 시점 검사와 진행 기록" });
  await expect(section).toBeVisible();
  await expect(section.getByText(/통과 · 위반 0건|위반 [0-9]+건|미확인/).first()).toBeVisible();
  await expect(
    section.getByText("공식 품질 이력은 별도 측정점입니다.", { exact: false }),
  ).toBeVisible();
  await section.getByText(/병합 PR 및 검증 기록/).click();
  await expect(section.getByText(/PR #/).first()).toBeVisible();
  const p1 = section.getByText(/P1 측정/);
  await p1.click();
  await p1.locator("..").getByText("/admin · 1440×960").click();
  await expect(
    p1
      .locator("..")
      .getByText("/admin · 1440×960")
      .locator("..")
      .getByText(/첫 진입 · [0-9]+ ms/),
  ).toBeVisible();
});
