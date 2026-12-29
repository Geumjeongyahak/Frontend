import { test, expect } from "@playwright/test";
import { verifyStack } from "./isolated-api";
import { readFileSync } from "node:fs";
const matrix: { routes: { id: string; url: string }[] } = JSON.parse(
  readFileSync("docs/migration/verification-matrix.json", "utf8"),
);
test.use({
  serviceWorkers: "block",
  locale: "ko-KR",
  timezoneId: "Asia/Seoul",
  viewport: { width: 1440, height: 960 },
});
test("staff landing states and invalid detail IDs as administrator", async ({ page, context }) => {
  test.setTimeout(180000);
  verifyStack();
  const site = "http://127.0.0.1:3000",
    api = "http://127.0.0.1:18080";
  const writes: string[] = [],
    errors: string[] = [];
  await context.route("**/*", (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (![site, api].includes(url.origin)) return route.abort();
    if (
      url.origin === api &&
      !["GET", "OPTIONS", "HEAD"].includes(req.method()) &&
      !url.pathname.startsWith("/api/v1/auth/")
    ) {
      writes.push(req.method() + " " + url.pathname);
      return route.abort();
    }
    return route.continue();
  });
  await page.routeWebSocket("**/*", (socket) => socket.close());
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + new URL(r.url()).pathname);
  });

  await page.goto(site + "/admin/login");
  const form = page.getByRole("form", { name: "로그인 폼" });
  await form.getByLabel("이메일", { exact: true }).fill("admin@example.test");
  await form.getByLabel("비밀번호", { exact: true }).fill("BrowserOnly1!");
  await form.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page).toHaveURL(site + "/admin");

  const states: Record<string, string[]> = {
    R31: ["서류 양식 작성하기", "작성 완료", "파일 선택"],
    R32: ["서류 양식이 없습니다.", "내가 작성한 글만 보기"],
    R34: ["시험 문제 자료 작성하기", "작성 완료", "파일 선택"],
    R35: ["시험 문제 자료가 없습니다.", "내가 작성한 글만 보기"],
    R37: ["테스트분반 인수인계서 채널을 찾을 수 없습니다.", "파일 선택"],
    R38: ["테스트분반 인수인계서 채널을 찾지 못했습니다.", "분류 선택"],
    R39: ["교학 회의록을 불러오지 못했습니다."],
    R40: ["교학 회의록 작성하기", "회의 전", "회의 후", "파일 선택"],
    R41: ["교학 회의록이 없습니다.", "내가 작성한 글만 보기"],
    R42: ["교사 연락망", "학생 연락망", "테스트분반"],
    R43: ["교칙 채널을 찾을 수 없습니다.", "편집"],
    R45: ["게시판 유형", "작성 완료", "파일 선택", "테스트분반"],
    R46: ["게시글이 없습니다.", "내가 작성한 글만 보기"],
    R47: ["학사 일정", "새 일정 추가", "12월", "2026"],
    R48: ["결강 신청 사유", "00.00.00", "대기 중"],
    R49: ["결강 신청서 작성하기", "결강 신청 사유", "작성 완료"],
    R50: ["결강 신청 내역이 없습니다.", "내가 작성한 신청서만 보기"],
    R51: ["활동 일자", "수업 내용", "1교시", "3교시"],
    R52: ["출석부 추가하기", "지각", "결석"],
    R53: ["수업 일지가 없습니다.", "새 수업 일지 작성하기"],
    R54: ["등록된 교환 제안이 없습니다.", "00.00.00"],
    R55: ["교환 신청 사유", "00.00.00", "대기 중"],
    R56: ["교환 신청서 작성하기", "만료일", "작성 완료"],
    R57: ["교환 신청 내역이 없습니다.", "내가 작성한 신청서만 보기"],
    R59: ["주말 시간표", "테스트분반", "1교시", "2교시", "3교시"],
    R61: ["결제 유형", "상세 품목", "품목 추가하기"],
    R62: ["결제 신청 내역이 없습니다.", "내가 작성한 글만 보기"],
  };
  const failures: string[] = [];
  page.on("pageerror", (e) => failures.push(e.message.slice(0, 80)));
  for (const [id, labels] of Object.entries(states)) {
    const route = matrix.routes.find((r) => r.id === id);
    if (!route) throw Error("Missing route " + id);
    await test.step(id, async () => {
      const url =
        site +
        route.url.replace("[postId]", "abc") +
        (id === "R47" ? "?date=2026-12-15" : id === "R53" ? "?keyword=empty-journal-fixture" : "");
      const journalResponse =
        id === "R53"
          ? page.waitForResponse((r) => {
              const requestUrl = new URL(r.url());
              return (
                r.request().method() === "GET" &&
                requestUrl.origin === api &&
                requestUrl.pathname === "/api/v1/daily-schedules" &&
                requestUrl.searchParams.get("keyword") === "empty-journal-fixture"
              );
            })
          : null;
      await page.goto(url);
      if (journalResponse) {
        const response = await journalResponse;
        expect(response.status()).toBe(200);
        expect((await response.json()).content).toEqual([]);
      }
      await expect(page).toHaveURL(url);
      for (const label of labels) await expect(page.locator("body")).toContainText(label);
      if (id === "R59") {
        const picker = page.locator('input[type="date"]');
        await picker.fill("2026-12-15");
        await expect(page.locator("body")).toContainText("12/19");
        await page.getByRole("button", { name: "다음 주", exact: true }).click();
        await expect(page.locator("body")).toContainText("12/26");
      }
      if (id === "R39") expect(errors).toContain("400 /api/v1/meeting-records/NaN");
      expect(writes).toEqual([]);
      expect(failures).toEqual([]);
    });
  }
  expect(errors).toEqual(["400 /api/v1/meeting-records/NaN"]);
});
