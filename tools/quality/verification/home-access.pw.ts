import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
const inboxKey = "geumjeongyahak:pwa-notifications";

type Cleanup = { path: string; token: string };

async function create<T>(
  path: string,
  token: string,
  body: object,
  cleanup: Cleanup[],
): Promise<T & { id: number }> {
  const result = await apiRequest("POST", path, body, token);
  expect([200, 201], "POST " + path).toContain(result.status);
  const data = result.data as T & { id: number };
  requireIsolation(Number.isSafeInteger(data?.id) && data.id > 0);
  cleanup.push({ path: path + "/" + data.id, token });
  return data;
}

async function cleanOwned(cleanup: Cleanup[]) {
  const failures: string[] = [];
  for (const item of [...cleanup].reverse()) {
    const result = await apiRequest("DELETE", item.path, undefined, item.token);
    if (![200, 204].includes(result.status)) failures.push(item.path + ": " + result.status);
  }
  expect(failures, "synthetic fixture cleanup").toEqual([]);
}

async function session(browser: Browser, token?: string, mobile = false) {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 },
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
  });
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  await context.routeWebSocket("**/*", (socket) => socket.close());
  if (token) {
    await context.addInitScript(
      ({ site, token }) => {
        if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
      },
      { site, token },
    );
  }
  return { context, page: await context.newPage() };
}

async function expectDesktopHeader(page: Page) {
  const header = page.locator("header").first();
  await expect(header).toBeVisible();
  await header.getByRole("link", { name: "기관 정보" }).hover();
  await expect(page.getByRole("link", { name: "연혁", exact: true })).toHaveAttribute(
    "href",
    "/info/history",
  );
  await page.mouse.move(0, 959);
}

test("PC guest sees public notice and is redirected from protected meetings", async ({
  browser,
}) => {
  verifyStack();
  const cleanup: Cleanup[] = [];
  const guest = await session(browser);
  try {
    const admin = await login("admin@example.test");
    const suffix = randomUUID();
    const channel = await create(
      "channels",
      admin,
      {
        name: "홈공지검증-" + suffix,
        channelType: "NOTICE",
        accessLevel: "READ_WRITE",
        allowGuestRead: true,
        isActive: true,
        isDefault: false,
      },
      cleanup,
    );
    const title = "홈 공개 공지 " + suffix;
    await create(
      "channels/" + channel.id + "/posts",
      admin,
      {
        title,
        contentHtml: "<p>합성 공지 본문</p>",
        status: "PUBLISHED",
        isPinned: true,
      },
      cleanup,
    );

    const page = guest.page;
    const protectedReads: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.origin === api && url.pathname === "/api/v1/meeting-records")
        protectedReads.push(request.method());
    });
    await page.goto(site);
    await expectDesktopHeader(page);
    await expect(page.getByRole("link", { name: new RegExp(title) })).toHaveAttribute(
      "href",
      /\/staff\/board\/\d+\?channelId=\d+&public=1/,
    );
    const meetings = page.getByRole("heading", { name: "교학회의록" }).locator("..");
    await expect(page.getByText("로그인이 필요합니다.", { exact: true }).first()).toBeVisible();
    expect(protectedReads).toEqual([]);
    await meetings.getByRole("button", { name: "더보기" }).click();
    await expect(page).toHaveURL(site + "/login");
  } finally {
    await guest.context.close();
    await cleanOwned(cleanup);
  }
});

test("teacher PC and mobile home, inbox and admin denial", async ({ browser }) => {
  verifyStack();
  const cleanup: Cleanup[] = [];
  let context: Awaited<ReturnType<typeof session>>["context"] | undefined;
  try {
    const admin = await login("admin@example.test");
    const email = "home-" + randomUUID() + "@example.test";
    await create(
      "users",
      admin,
      {
        email,
        password: "BrowserOnly1!",
        name: "홈검증교원",
        birthDate: "1990-01-01",
        role: "VOLUNTEER",
      },
      cleanup,
    );
    const teacher = await login(email);
    const title = "홈 교학회의록 " + randomUUID();
    const record = await create(
      "meeting-records",
      teacher,
      {
        title,
        agenda: "<p>합성 홈 검증</p>",
      },
      cleanup,
    );
    const view = await session(browser, teacher);
    context = view.context;
    const page = view.page;
    await page.goto(site);
    await expectDesktopHeader(page);
    await expect(page.getByRole("link", { name: "마이페이지" })).toHaveAttribute("href", "/mypage");
    await expect(page.getByRole("heading", { name: "주간 일정" })).toBeVisible();
    await page.getByRole("button", { name: new RegExp(title) }).click();
    await expect(page).toHaveURL(site + "/staff/archive/meeting-records/" + record.id);
    await expect(page.getByText(title, { exact: true })).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(site);
    await expect(page.getByText("안녕하세요,", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "이번주 일정" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "시간표 보기" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "신청서 작성하기" })).toBeVisible();

    const id = randomUUID();
    const body = "합성 알림 " + id;
    await page.evaluate(
      ({ key, id, body }) => {
        localStorage.setItem(
          key,
          JSON.stringify([
            {
              id,
              title: "검증 알림",
              body,
              category: "검증",
              targetUrl: "/info/history",
              receivedAt: new Date().toISOString(),
              read: false,
            },
          ]),
        );
      },
      { key: inboxKey, id, body },
    );
    await page.reload();
    const bell = page.getByRole("button", { name: "알림함 열기" });
    await expect(bell.getByText("1", { exact: true })).toBeVisible();
    await bell.click();
    await expect(page).toHaveURL(site + "/notifications");
    const card = page.getByRole("button", { name: new RegExp(body) });
    await expect(card).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key) ?? "[]") as unknown[],
          inboxKey,
        ),
      )
      .toEqual([expect.objectContaining({ id, read: true })]);
    await card.click();
    await expect(page).toHaveURL(site + "/info/history");
    await expect(page.getByRole("heading", { name: "연혁", exact: true })).toBeVisible();

    await page.goto(site + "/admin");
    await expect(page).toHaveURL(site + "/admin/access-denied");
    await expect(
      page.getByRole("heading", { name: "관리자 페이지 접근 권한이 없습니다." }),
    ).toBeVisible();
    await expect(page.getByLabel("관리자 메뉴")).toHaveCount(0);
  } finally {
    await context?.close();
    await cleanOwned(cleanup);
  }
});

test("administrator dashboard summary and menu navigation", async ({ browser }) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const view = await session(browser, admin);
  try {
    const page = view.page;
    await page.goto(site + "/admin");
    await expect(page.getByRole("heading", { name: "대시보드", exact: true })).toBeVisible();
    const menu = page.getByLabel("관리자 메뉴");
    await expect(menu.getByRole("button", { name: "사용자 관리" })).toBeVisible();
    await expect(page.getByRole("button", { name: /대기 중인 결제 요청/ })).toBeVisible();
    await menu.getByRole("button", { name: "사용자 관리" }).click();
    await expect(page.getByRole("heading", { name: "사용자 관리", exact: true })).toBeVisible();
    await menu.getByRole("button", { name: "대시보드" }).click();
    await expect(page.getByRole("heading", { name: "대시보드", exact: true })).toBeVisible();
  } finally {
    await view.context.close();
  }
});
