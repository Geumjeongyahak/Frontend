import { test, expect } from "@playwright/test";

test("selects a captured region and opens revision-pinned evidence", async ({ page, context }) => {
  const revision = "a".repeat(40);
  const fixture = {
    inspector: {
      status: "available",
      kind: "historical",
      revision,
      buildRevision: "b".repeat(40),
      screens: [
        {
          id: "admin",
          title: "관리자",
          route: "/admin",
          role: "admin",
          state: "copy",
          viewport: { width: 100, height: 100 },
          scroll: { x: 0, y: 0 },
          image:
            "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII=",
          regions: [
            {
              id: "copy",
              label: "복사 모달",
              box: { x: 0, y: 0, width: 50, height: 50 },
              source: {
                path: "components/Example.tsx",
                startLine: 1,
                endLine: 3,
                layer: "legacy",
                slice: "lesson-management",
                segment: "ui",
                dependencies: [{ path: "api/subject.ts", typeOnly: true }],
                functions: [
                  {
                    name: "getSubjectsForCell",
                    declaration: {
                      path: "src/entities/subject/select.ts",
                      startLine: 4,
                      endLine: 12,
                    },
                  },
                  { name: "getPeriodSubject", declaration: null },
                ],
              },
              links: {
                workId: "B02",
                scenarioIds: ["SCHEDULE-COPY-003"],
                apiIds: ["subject.copySubjects"],
                stateIds: ["B02"],
                flowPath: null,
              },
            },
          ],
        },
      ],
    },
  };
  await context.route("**/*virtual:migration-data*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "export default " + JSON.stringify(fixture),
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "분석 정보", exact: true }).click();
  await page.getByRole("button", { name: "Architecture Inspector 보기" }).click();
  await expect(page.getByText("과거 병합 자료")).toBeVisible();
  await expect(page.getByText("b".repeat(40))).toBeVisible();
  await page.getByRole("button", { name: "복사 모달" }).click();
  await expect(page.getByRole("link", { name: /components\/Example.tsx/ })).toHaveAttribute(
    "href",
    new RegExp("/blob/" + revision + "/components/Example.tsx#L1-L3$"),
  );
  await expect(page.getByText(/SCHEDULE-COPY-003/)).toBeVisible();
  await page.getByText("시간표 선택 함수 호출 근거").click();
  await expect(page.getByRole("link", { name: /getSubjectsForCell/ })).toHaveAttribute(
    "href",
    new RegExp("/blob/" + revision + "/src/entities/subject/select.ts#L4-L12$"),
  );
  await expect(page.getByText("getPeriodSubject · 미확인")).toBeVisible();
  await page.getByText("파일의 정적 import 의존 관계").click();
  await expect(page.getByRole("link", { name: "api/subject.ts" })).toBeVisible();
  await page.getByRole("button", { name: "뒤로" }).click();
  await expect(page.getByRole("heading", { name: "분석 정보" })).toBeVisible();
});
