import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { login, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
const email = "admin@example.test";
const syntheticTempToken = "synthetic-browser-connect";

test.use({ screenshot: "off" });

async function isolatedPage(
  browser: Browser,
  width: number,
): Promise<{
  context: BrowserContext;
  page: Page;
  token: string;
  connectRequests: { count: number; authorized: boolean; correctBody: boolean; starts: number };
}> {
  verifyStack();
  const token = await login(email);
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
  });
  const connectRequests = { count: 0, authorized: false, correctBody: false, starts: 0 };
  const cors = {
    "Access-Control-Allow-Origin": site,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (![site, api].includes(url.origin)) return route.abort();
    if (
      url.origin === api &&
      url.pathname === "/api/v1/auth/google" &&
      request.isNavigationRequest()
    ) {
      connectRequests.starts++;
      // Stop before any redirect to the external identity provider.
      return route.fulfill({ contentType: "text/html", body: "<p>Synthetic OAuth handoff</p>" });
    }
    if (url.origin === api && url.pathname === "/api/v1/auth/google/connect") {
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      if (request.method() === "POST") {
        connectRequests.count++;
        connectRequests.authorized = request.headers().authorization === "Bearer " + token;
        connectRequests.correctBody = request.postDataJSON()?.tempToken === syntheticTempToken;
        return route.fulfill({
          status: 503,
          json: { message: "Synthetic failure" },
          headers: cors,
        });
      }
    }
    return route.continue();
  });
  const page = await context.newPage();
  await page.routeWebSocket("**/*", (socket) => socket.close());
  await page.goto(site + "/login");
  await page.evaluate((value) => localStorage.setItem("geumjeongyahak.accessToken", value), token);
  return { context, page, token, connectRequests };
}

for (const width of [1440, 390]) {
  test("R18 shows and edits the synthetic profile at width " + width, async ({ browser }) => {
    const { context, page } = await isolatedPage(browser, width);
    try {
      await page.goto(site + "/mypage");
      await expect(
        page.getByRole("heading", { name: "내 정보", exact: true }).filter({ visible: true }),
      ).toBeVisible();
      await expect(page.getByText(email, { exact: true }).filter({ visible: true })).toBeVisible();
      await page
        .getByRole("button", { name: "정보 수정", exact: true })
        .filter({ visible: true })
        .click();
      const name = page.getByLabel("이름", { exact: true }).filter({ visible: true });
      await expect(name).toBeVisible();
      await name.fill("합성 취소 입력");
      await page
        .getByRole("button", { name: "취소", exact: true })
        .filter({ visible: true })
        .click();
      await expect(page.getByText(email, { exact: true }).filter({ visible: true })).toBeVisible();
      await expect(
        page.getByRole("button", { name: "구글 계정 연동" }).filter({ visible: true }),
      ).toBeVisible();
    } finally {
      await context.close();
    }
  });
}

test("R26 opens settings from mobile profile and returns to the profile", async ({ browser }) => {
  const { context, page } = await isolatedPage(browser, 390);
  try {
    await page.goto(site + "/mypage");
    await page
      .getByRole("button", { name: "환경 설정", exact: true })
      .filter({ visible: true })
      .click();
    await expect(page).toHaveURL(site + "/settings");
    await expect(page.getByRole("heading", { name: "환경 설정" })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "알림 허용" })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "위치 권한 허용" })).toBeVisible();
    await page.getByRole("button", { name: "마이페이지로 이동" }).click();
    await expect(page).toHaveURL(site + "/mypage");
    await expect(page.getByText(email, { exact: true }).filter({ visible: true })).toBeVisible();
  } finally {
    await context.close();
  }
});

test("A03-boundary failed Google connection retains the existing account", async ({ browser }) => {
  const { context, page, token, connectRequests } = await isolatedPage(browser, 1440);
  try {
    await page.goto(site + "/mypage");
    await expect(page.getByText(email, { exact: true }).filter({ visible: true })).toBeVisible();
    await page.getByRole("button", { name: "구글 계정 연동" }).filter({ visible: true }).click();
    await expect.poll(() => connectRequests.starts).toBe(1);
    // The synthetic callback replaces the external OAuth exchange.
    await page.goto(site + "/auth/google/callback?tempToken=" + syntheticTempToken);
    await expect(
      page.getByText("구글 로그인 처리에 실패했습니다. 다시 시도해 주세요."),
    ).toBeVisible();
    expect(connectRequests.count).toBe(1);
    expect(connectRequests.authorized).toBe(true);
    expect(connectRequests.correctBody).toBe(true);
    const state = await page.evaluate(
      (expectedToken) => ({
        sameToken: localStorage.getItem("geumjeongyahak.accessToken") === expectedToken,
        intentCleared: sessionStorage.getItem("geumjeongyahak.googleOAuthIntent") === null,
      }),
      token,
    );
    expect(state).toEqual({ sameToken: true, intentCleared: true });
    await page.goto(site + "/mypage");
    await expect(page.getByText(email, { exact: true }).filter({ visible: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "정보 수정" }).filter({ visible: true }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});
