import { expect, test as base, type Page } from "@playwright/test";

const site = "http://127.0.0.1:3001";
const api = "http://127.0.0.1:18081";
const headers = {
  "access-control-allow-origin": site,
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, authorization",
};

type Reply = {
  path: string;
  body: unknown;
  response?: unknown;
  status?: number;
};

type AuthMock = {
  reply: (reply: Reply) => void;
};

const test = base.extend<{ auth: AuthMock }>({
  auth: [
    async ({ context, page }, provide) => {
      const pending: Reply[] = [];
      const received: { path: string; body: unknown }[] = [];
      const expected: Reply[] = [];
      const blocked: string[] = [];
      await context.route("**/*", async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin === site && ["GET", "HEAD"].includes(request.method())) {
          await route.continue();
          return;
        }
        if (url.origin === api && request.method() === "OPTIONS") {
          await route.fulfill({ status: 204, headers });
          return;
        }
        if (url.origin === api && request.method() === "POST") {
          const next = pending.shift();
          const body = request.postDataJSON();
          received.push({ path: url.pathname, body });
          if (next && next.path === url.pathname) {
            await route.fulfill({
              status: next.status ?? 200,
              headers,
              json: next.response ?? {},
            });
            return;
          }
        }
        if (
          url.origin === api &&
          request.method() === "GET" &&
          url.pathname === "/api/v1/users/me"
        ) {
          await route.fulfill({
            status: 200,
            headers,
            json: {
              id: 1,
              name: "Test",
              email: "member@example.test",
              role: "ADMIN",
              permissions: [],
            },
          });
          return;
        }
        // Destination screens may read unrelated data. Block those requests.
        if (url.origin === api && request.method() === "GET") {
          await route.abort();
          return;
        }
        blocked.push(url.origin + url.pathname);
        await route.abort();
      });
      await page.routeWebSocket("**/*", (socket) => socket.close());
      await provide({
        reply: (reply) => {
          pending.push(reply);
          expected.push(reply);
        },
      });
      expect(blocked).toEqual([]);
      expect(pending).toEqual([]);
      expect(received).toEqual(expected.map(({ path, body }) => ({ path, body })));
    },
    { auto: true },
  ],
});

async function visibleButton(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true }).filter({ visible: true });
}

test("R03 confirms email codes and displays the success result", async ({ page, auth }) => {
  auth.reply({
    path: "/api/v1/auth/email-verification/confirm",
    body: { email: "member@example.test", verificationCode: "123456" },
  });
  await page.goto(site + "/auth/email-verification?email=member%40example.test&code=123456");
  await expect(page).toHaveURL(site + "/auth/email-verification?status=success");
  await expect(page.getByText("이메일 인증이 완료되었습니다. 로그인해 주세요.")).toBeVisible();
});

test("R03 resends after a failed request and starts the cooldown", async ({ page, auth }) => {
  await page.goto(site + "/auth/email-verification?email=member%40example.test");
  auth.reply({
    path: "/api/v1/auth/email-verification/resend",
    body: { email: "member@example.test" },
    status: 503,
  });
  await (await visibleButton(page, "인증 메일 재발송")).click();
  await expect(page.getByText("재발송에 실패했습니다. 잠시 후 다시 시도해 주세요.")).toBeVisible();
  auth.reply({
    path: "/api/v1/auth/email-verification/resend",
    body: { email: "member@example.test" },
  });
  await (await visibleButton(page, "인증 메일 재발송")).click();
  await expect(page.getByText("인증 메일을 다시 발송했습니다.")).toBeVisible();
  await expect(page.getByRole("button", { name: /재발송 \d+초/ })).toBeDisabled();
});

test("R03 invalid verification links show the failure result", async ({ page, auth }) => {
  auth.reply({
    path: "/api/v1/auth/email-verification/confirm",
    body: { email: "member@example.test", verificationCode: "invalid" },
    status: 400,
  });
  await page.goto(site + "/auth/email-verification?email=member%40example.test&code=invalid");
  await expect(page).toHaveURL(site + "/auth/email-verification?status=invalid&errorCode=AUTH014");
  await expect(
    page.getByText("인증 링크가 올바르지 않습니다. 인증 메일을 다시 받아 주세요."),
  ).toBeVisible();
});

test("R04 Google callback forwards new users to signup and handles cancellation", async ({
  page,
}) => {
  await page.goto(
    site +
      "/auth/google/callback?tempToken=synthetic&signupRequired=true&name=Test&email=member%40example.test",
  );
  await expect(page).toHaveURL(/\/auth\/google\/signup\?/);
  await expect(page.getByLabel("이름", { exact: true })).toHaveValue("Test");

  await page.goto(
    site + "/auth/google/callback?tempToken=synthetic&signupRequired=true&connectedToLocal=true",
  );
  await expect(
    page.getByText("이미 가입된 계정이 있습니다. 구글 계정을 연결하시겠어요?"),
  ).toBeVisible();
  await (await visibleButton(page, "취소")).click();
  await expect(page).toHaveURL(site + "/login");
});

test("R04 callback login and R05 signup use synthetic tokens", async ({ page, auth }) => {
  await page.goto(site + "/login");
  await page.evaluate(() =>
    sessionStorage.setItem(
      "geumjeongyahak.googleOAuthIntent",
      JSON.stringify({ intent: "login", returnTo: "/admin" }),
    ),
  );
  auth.reply({
    path: "/api/v1/auth/google/login",
    body: { tempToken: "synthetic-login" },
    response: { accessToken: "synthetic-access", refreshToken: "synthetic-refresh" },
  });
  await page.goto(site + "/auth/google/callback?tempToken=synthetic-login");
  await expect(page).toHaveURL(site + "/admin");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("geumjeongyahak.accessToken")))
    .toBe("synthetic-access");

  await page.goto(site + "/auth/google/signup?tempToken=synthetic-signup&name=Test");
  await page.getByLabel("생년월일", { exact: true }).fill("1990-01-01");
  await page.getByLabel("전화번호", { exact: true }).fill("01012345678");
  auth.reply({
    path: "/api/v1/auth/google/signup",
    body: {
      tempToken: "synthetic-signup",
      name: "Test",
      phoneNumber: "010-1234-5678",
      birthDate: "1990-01-01",
    },
    response: { accessToken: "synthetic-access", refreshToken: "synthetic-refresh" },
  });
  await (await visibleButton(page, "추가 정보 제출")).click();
  await expect(page).toHaveURL(site + "/");
});

test("R06 requests a reset and R07 validates and confirms the link", async ({ page, auth }) => {
  await page.goto(site + "/auth/password-reset?email=member%40example.test");
  await expect(page.getByLabel("이메일", { exact: true })).toHaveValue("member@example.test");
  auth.reply({
    path: "/api/v1/auth/password-reset/request",
    body: { email: "member@example.test" },
    status: 503,
  });
  await (await visibleButton(page, "변경 링크 보내기")).click();
  await expect(
    page.getByText("메일 발송에 실패했습니다. 이메일을 확인한 뒤 다시 시도해 주세요."),
  ).toBeVisible();
  auth.reply({
    path: "/api/v1/auth/password-reset/request",
    body: { email: "member@example.test" },
  });
  await (await visibleButton(page, "변경 링크 보내기")).click();
  await expect(
    page.getByText("비밀번호 변경 링크를 보냈습니다. 메일함에서 링크를 열어 주세요."),
  ).toBeVisible();

  await page.goto(site + "/auth/reset-password?email=member%40example.test&code=123456");
  await page.getByLabel("새 비밀번호", { exact: true }).fill("SyntheticPassword1!");
  await page.getByLabel("새 비밀번호 확인", { exact: true }).fill("MismatchPassword1!");
  await expect(await visibleButton(page, "비밀번호 변경")).toBeDisabled();
  await page.getByLabel("새 비밀번호 확인", { exact: true }).fill("SyntheticPassword1!");
  auth.reply({
    path: "/api/v1/auth/password-reset/confirm",
    body: { email: "member@example.test", resetCode: "123456", newPassword: "SyntheticPassword1!" },
  });
  await (await visibleButton(page, "비밀번호 변경")).click();
  await expect(page).toHaveURL(site + "/login");
});

for (const viewport of [
  { width: 1440, height: 960 },
  { width: 390, height: 844 },
]) {
  test.describe("R21 registration " + viewport.width, () => {
    test.use({ viewport });
    test("validates and submits registration, then offers email resend", async ({ page, auth }) => {
      await page.goto(site + "/register");
      const visible = (label: string) =>
        page.getByLabel(label, { exact: true }).filter({ visible: true });
      await visible("이메일").fill("member@example.test");
      await visible("비밀번호").fill("SyntheticPassword1!");
      await visible("비밀번호 확인").fill("MismatchPassword1!");
      await visible("이름").fill("Test");
      await page.locator('input[name="birthDate"]').filter({ visible: true }).fill("1990-01-01");
      await expect(await visibleButton(page, "회원가입")).toBeDisabled();
      await visible("비밀번호 확인").fill("SyntheticPassword1!");
      auth.reply({
        path: "/api/v1/auth/signup",
        body: {
          email: "member@example.test",
          password: "SyntheticPassword1!",
          name: "Test",
          birthDate: "1990-01-01",
        },
      });
      await (await visibleButton(page, "회원가입")).click();
      await expect(page).toHaveURL(site + "/auth/email-verification");
      auth.reply({
        path: "/api/v1/auth/email-verification/resend",
        body: { email: "member@example.test" },
      });
      await (await visibleButton(page, "인증 메일 재발송")).click();
      await expect(page.getByText("인증 메일을 다시 발송했습니다.")).toBeVisible();
    });
  });
}
