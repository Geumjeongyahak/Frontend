import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";

async function read<T>(path: string, token?: string) {
  const result = await apiRequest("GET", path, undefined, token);
  expect(result.status, "GET " + path).toBe(200);
  return result.data as T;
}

async function write<T>(method: string, path: string, token: string, body?: object) {
  const result = await apiRequest(method, path, body, token);
  expect([200, 201, 204], method + " " + path + " returned " + result.status).toContain(
    result.status,
  );
  return result.data as T;
}

async function session(browser: Browser, token?: string) {
  const context = await browser.newContext({
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
  });
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  const page = await context.newPage();
  await page.routeWebSocket("**/*", (ws) => ws.close());
  if (token) {
    await page.addInitScript(
      ({ site, token }) => {
        if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
      },
      { site, token },
    );
  }
  return { context, page };
}

async function mutation(page: Page, method: string, path: string, action: () => Promise<void>) {
  const response = page.waitForResponse(
    (r) => r.request().method() === method && new URL(r.url()).pathname === "/api/v1/" + path,
  );
  await action();
  const result = await response;
  expect(result.ok(), method + " " + path + " returned " + result.status()).toBeTruthy();
  return result;
}

test("institution public pages and admin CRUD", async ({ browser }) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const suffix = randomUUID().slice(0, 8);
  const administrator = await session(browser, admin);
  const publicView = await session(browser);
  const owned: { path: string; id: number }[] = [];
  const cases = [
    { path: "history", route: "/info/history", marker: "연혁검증-" + suffix, label: "세부 내용" },
    {
      path: "departments",
      route: "/info/departments",
      marker: "부서검증-" + suffix,
      label: "조직명",
    },
    { path: "classes", route: "/info/classes", marker: "반검증-" + suffix, label: "반 이름" },
  ];
  try {
    for (const item of cases) {
      const page = administrator.page;
      await publicView.page.goto(site + item.route, { waitUntil: "networkidle" });
      await expect(publicView.page.getByRole("button", { name: "수정", exact: true })).toHaveCount(
        0,
      );
      await page.goto(site + item.route, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "수정", exact: true }).click();
      await page.getByRole("button", { name: "추가", exact: true }).click();
      let dialog = page.getByRole("dialog");
      if (item.path === "history") {
        await dialog.getByLabel("날짜").fill("1997-04-17");
      } else if (item.path === "departments") {
        await dialog.getByLabel("담당자").fill("합성 담당자");
        await dialog.getByLabel("주요 업무").fill("합성 업무");
      } else {
        await dialog.getByLabel("구분").selectOption("weekday");
        await dialog.getByLabel("학습 내용").fill("합성 학습");
      }
      await dialog.getByLabel(item.label).fill(item.marker);
      const created = await mutation(page, "POST", "site-contents/" + item.path, () =>
        dialog.getByRole("button", { name: "추가 완료" }).click(),
      );
      const record = (await created.json()) as { id: number };
      requireIsolation(Number.isSafeInteger(record.id) && record.id > 0);
      owned.push({ path: item.path, id: record.id });
      await expect(dialog).toBeHidden();
      await expect(page.getByText(item.marker, { exact: true })).toBeVisible();
      await publicView.page.reload({ waitUntil: "networkidle" });
      await expect(publicView.page.getByText(item.marker, { exact: true })).toBeVisible();

      const card =
        item.path === "history"
          ? page.getByText(item.marker, { exact: true }).locator("..")
          : page.locator("article").filter({ hasText: item.marker });
      await card.getByRole("button", { name: "수정", exact: true }).click();
      dialog = page.getByRole("dialog");
      await dialog.getByLabel(item.label).fill(item.marker + "-수정");
      await mutation(page, "PUT", "site-contents/" + item.path + "/" + record.id, () =>
        dialog.getByRole("button", { name: "수정 완료" }).click(),
      );
      await expect(dialog).toBeHidden();
      await expect(page.getByText(item.marker + "-수정", { exact: true })).toBeVisible();
      const saved = await read<unknown>("site-contents/" + item.path);
      expect(JSON.stringify(saved)).toContain(item.marker + "-수정");
      await publicView.page.reload({ waitUntil: "networkidle" });
      await expect(publicView.page.getByText(item.marker + "-수정", { exact: true })).toBeVisible();

      const editedCard =
        item.path === "history"
          ? page.getByText(item.marker + "-수정", { exact: true }).locator("..")
          : page.locator("article").filter({ hasText: item.marker + "-수정" });
      await editedCard.getByRole("button", { name: "수정", exact: true }).click();
      dialog = page.getByRole("dialog");
      await mutation(page, "DELETE", "site-contents/" + item.path + "/" + record.id, () =>
        dialog.getByRole("button", { name: "삭제", exact: true }).click(),
      );
      await expect(dialog).toBeHidden();
      await expect(page.getByText(item.marker + "-수정", { exact: true })).toHaveCount(0);
      expect(JSON.stringify(await read<unknown>("site-contents/" + item.path))).not.toContain(
        item.marker,
      );
      owned.pop();
    }
  } finally {
    await administrator.context.close();
    await publicView.context.close();
    for (const record of owned) {
      await apiRequest(
        "DELETE",
        "site-contents/" + record.path + "/" + record.id,
        undefined,
        admin,
      );
    }
  }
});

test("teacher application cancellation and admin review", async ({ browser }) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const suffix = randomUUID().slice(0, 8);
  const email = "institution-" + randomUUID() + "@example.test";
  const name = "신청검증-" + suffix;
  const students = await read<{ name: string; classrooms: { id: number; name: string }[] }[]>(
    "students",
    admin,
  );
  requireIsolation(
    students.some(
      (s) => s.name === "테스트학생" && s.classrooms.some((c) => c.name === "테스트분반"),
    ),
  );
  let classroomId: number | undefined;
  let userId: number | undefined;
  let subjectId: number | undefined;
  const contexts: { close: () => Promise<void> }[] = [];
  try {
    const user = await write<{ id: number }>("POST", "users", admin, {
      email,
      password: "BrowserOnly1!",
      name,
      birthDate: "1990-01-01",
      phoneNumber: "010-1234-5678",
      role: "GUEST",
    });
    requireIsolation(Number.isSafeInteger(user.id) && user.id > 0);
    userId = user.id;
    const classroom = await write<{ id: number }>("POST", "classrooms", admin, {
      name: "신청분반-" + suffix,
      type: "WEEKDAY",
    });
    requireIsolation(Number.isSafeInteger(classroom.id) && classroom.id > 0);
    classroomId = classroom.id;
    const subject = await write<{ id: number }>("POST", "subjects", admin, {
      classroomId: classroom.id,
      name: "신청과목-" + suffix,
      dayOfWeek: "MONDAY",
      period: 1,
      startAt: "2099-06-01",
      endAt: "2099-06-02",
      startTime: "18:37:00",
      endTime: "19:17:00",
    });
    requireIsolation(Number.isSafeInteger(subject.id) && subject.id > 0);
    subjectId = subject.id;
    const guest = await login(email);
    const applicant = await session(browser, guest);
    const administrator = await session(browser, admin);
    contexts.push(applicant.context, administrator.context);
    const page = applicant.page;
    await page.goto(site + "/apply", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "교사 신청" })).toBeVisible();
    await expect(page.getByText(/고등학교를 졸업하신 분이라면/)).toBeVisible();
    await page.getByRole("link", { name: "지원서 작성하기" }).click();
    await expect(page).toHaveURL(site + "/apply/write");
    async function submit() {
      await page.goto(site + "/apply/write", { waitUntil: "networkidle" });
      await page.getByLabel("주소", { exact: true }).fill("합성 주소");
      await page.getByLabel("최종 학력 및 전공").fill("합성 학력");
      await page.getByLabel("지원 희망하는 과목과 요일").selectOption(String(subjectId));
      await page.locator("#motivation").fill("합성 동기");
      await page.locator("#desiredTeacherImage").fill("합성 교사상");
      let submissions = 0;
      const countSubmission = (request: import("@playwright/test").Request) => {
        if (
          request.method() === "POST" &&
          new URL(request.url()).pathname === "/api/v1/teacher-applications"
        )
          submissions++;
      };
      page.on("request", countSubmission);
      await page.getByRole("button", { name: "제출", exact: true }).click();
      expect(
        await page
          .locator("#meaningOfSharing")
          .evaluate((element: HTMLTextAreaElement) => element.validity.valueMissing),
      ).toBe(true);
      expect(submissions).toBe(0);
      await expect(page.getByLabel("주소", { exact: true })).toHaveValue("합성 주소");
      await expect(page.getByLabel("최종 학력 및 전공")).toHaveValue("합성 학력");
      await expect(page.locator("#motivation")).toHaveValue("합성 동기");
      await expect(page.locator("#desiredTeacherImage")).toHaveValue("합성 교사상");
      page.off("request", countSubmission);
      await page.locator("#meaningOfSharing").fill("합성 나눔");
      await mutation(page, "POST", "teacher-applications", () =>
        page.getByRole("button", { name: "제출", exact: true }).click(),
      );
      await expect(page).toHaveURL(/\/apply\/status$/);
      const mine = await read<{ application: { id: number; status: string } }>(
        "teacher-applications/me",
        guest,
      );
      expect(mine.application.status).toBe("PENDING");
      await page.getByRole("button", { name: /대기/ }).click();
      await expect(page.getByText("합성 동기", { exact: true })).toBeVisible();
      return mine.application.id;
    }
    const cancelled = await submit();
    await mutation(page, "DELETE", "teacher-applications/" + cancelled, () =>
      page.getByRole("button", { name: "교원 신청 취소" }).click(),
    );
    await expect(page.getByText("지원 현황이 없습니다.")).toBeVisible();
    expect(
      (await read<{ status: string }>("admin/teacher-applications/" + cancelled, admin)).status,
    ).toBe("CANCELLED");

    const rejected = await submit();
    const review = administrator.page;
    await review.goto(site + "/admin", { waitUntil: "networkidle" });
    await review
      .getByRole("navigation", { name: "관리자 메뉴" })
      .getByRole("button", { name: "교사 신청 관리", exact: true })
      .click();
    await review.getByLabel("교사 신청 상태 필터").selectOption("PENDING");
    await review.getByPlaceholder("이름 or 연락처 or 상태 검색").fill(name);
    await review.getByRole("row").filter({ hasText: name }).click();
    const panel = review.locator('[aria-label="교사 신청 상세"]');
    await panel.getByRole("button", { name: "반려", exact: true }).click();
    await panel.getByPlaceholder("검토 메모를 입력해 주세요.").fill("합성 반려 사유");
    await panel.getByRole("button", { name: "확인" }).click();
    await mutation(review, "PATCH", "admin/teacher-applications/" + rejected + "/reject", () =>
      review
        .getByRole("dialog", { name: "교사 신청 처리" })
        .getByRole("button", { name: "확인" })
        .click(),
    );
    expect(
      await read<{ status: string; reviewNote: string }>(
        "admin/teacher-applications/" + rejected,
        admin,
      ),
    ).toMatchObject({ status: "REJECTED", reviewNote: "합성 반려 사유" });
    await page.goto(site + "/apply/status", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /반려/ }).click();
    await expect(page.getByText("합성 반려 사유", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "교원 신청 취소" })).toHaveCount(0);

    const approved = await submit();
    await review.reload({ waitUntil: "networkidle" });
    await review
      .getByRole("navigation", { name: "관리자 메뉴" })
      .getByRole("button", { name: "교사 신청 관리", exact: true })
      .click();
    await review.getByLabel("교사 신청 상태 필터").selectOption("PENDING");
    await review.getByPlaceholder("이름 or 연락처 or 상태 검색").fill(name);
    await review.getByRole("row").filter({ hasText: name }).click();
    await panel.getByRole("button", { name: "승인", exact: true }).click();
    await mutation(review, "PATCH", "admin/teacher-applications/" + approved + "/approve", () =>
      review
        .getByRole("dialog", { name: "교사 신청 처리" })
        .getByRole("button", { name: "확인" })
        .click(),
    );
    await expect
      .poll(
        async () =>
          (await read<{ status: string }>("admin/teacher-applications/" + approved, admin)).status,
      )
      .toBe("APPROVED");
    await expect
      .poll(async () => (await read<{ role: string }>("users/" + userId, admin)).role)
      .toBe("VOLUNTEER");
    await page.goto(site + "/apply/status", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /승인/ }).click();
    await expect(page.getByRole("button", { name: "교원 신청 취소" })).toHaveCount(0);
  } finally {
    for (const context of contexts) await context.close();
    if (subjectId) await apiRequest("DELETE", "subjects/" + subjectId, undefined, admin);
    if (classroomId) await apiRequest("DELETE", "classrooms/" + classroomId, undefined, admin);
    if (userId) await apiRequest("DELETE", "users/" + userId, undefined, admin);
  }
});
