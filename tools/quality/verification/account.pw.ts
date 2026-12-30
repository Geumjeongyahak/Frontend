import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";

async function signIn(page: Page, email: string, password: string) {
  const form = page.getByRole("form", { name: "로그인 폼" });
  await form.getByLabel("이메일", { exact: true }).fill(email);
  await form.getByLabel("비밀번호", { exact: true }).fill(password);
  const response = page.waitForResponse(
    (r) => r.url() === api + "/api/v1/auth/login" && r.request().method() === "POST",
  );
  await form.getByRole("button", { name: "로그인", exact: true }).click();
  return (await response).status();
}

test("email login, self profile changes and logout revoke the refresh session", async ({
  browser,
}) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const suffix = randomUUID();
  const email = "account-" + suffix + "@example.test";
  const updatedEmail = "updated-" + suffix + "@example.test";
  const otherEmail = "other-" + suffix + "@example.test";
  const password = "BrowserOnly1!";
  const nextPassword = "BrowserChanged2!";
  const owned: number[] = [];
  const context = await browser.newContext({
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
  });
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  const page = await context.newPage();
  await page.routeWebSocket("**/*", (socket) => socket.close());
  try {
    for (const [address, name] of [
      [email, "합성 계정"],
      [otherEmail, "합성 중복 계정"],
    ]) {
      const result = await apiRequest(
        "POST",
        "users",
        {
          email: address,
          password,
          name,
          birthDate: "1990-01-01",
          phoneNumber: "010-1234-5678",
          role: "GUEST",
        },
        admin,
      );
      const id = (result.data as { id?: number } | null)?.id;
      requireIsolation(result.status === 201 && typeof id === "number" && Number.isSafeInteger(id));
      owned.push(id);
    }

    await page.goto(site + "/mypage", { waitUntil: "networkidle" });
    await expect(
      page.getByText("로그인이 필요한 페이지입니다.").filter({ visible: true }),
    ).toBeVisible();
    await page.goto(site + "/login");
    expect(await signIn(page, email, "WrongExample1!")).toBe(401);
    await expect(
      page.getByText("입력하신 정보를 다시 확인해주세요.").filter({ visible: true }),
    ).toBeVisible();
    expect(await signIn(page, email, password)).toBe(200);
    await expect(page).toHaveURL(site + "/");
    await page.getByRole("link", { name: "마이페이지", exact: true }).click();
    await expect(page).toHaveURL(site + "/mypage");
    await expect(page.getByText(email, { exact: true }).filter({ visible: true })).toBeVisible();

    await page.getByRole("button", { name: "정보 수정" }).click();
    await page.getByLabel("이름", { exact: true }).filter({ visible: true }).fill("취소할 이름");
    await page.getByRole("button", { name: "취소", exact: true }).click();
    await expect(
      page.getByLabel("내 정보").getByText("합성 계정", { exact: true }).filter({ visible: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "정보 수정" }).click();
    await page.getByLabel("이메일", { exact: true }).filter({ visible: true }).fill(otherEmail);
    const denied = page.waitForResponse(
      (r) => r.url() === api + "/api/v1/users/me" && r.request().method() === "PATCH",
    );
    await page.getByRole("button", { name: "확인", exact: true }).click();
    expect((await denied).status()).toBe(409);
    await expect(page.getByLabel("이메일", { exact: true }).filter({ visible: true })).toHaveValue(
      otherEmail,
    );
    await expect(page.getByRole("button", { name: "확인", exact: true })).toBeEnabled();

    await page
      .getByLabel("이름", { exact: true })
      .filter({ visible: true })
      .fill("수정된 합성 계정");
    await page.getByLabel("이메일", { exact: true }).filter({ visible: true }).fill(updatedEmail);
    await page
      .getByLabel("전화번호", { exact: true })
      .filter({ visible: true })
      .fill("01098765432");
    await page
      .getByLabel("새 비밀번호", { exact: true })
      .filter({ visible: true })
      .fill(nextPassword);
    await page
      .getByLabel("비밀번호 확인", { exact: true })
      .filter({ visible: true })
      .fill("MismatchExample2!");
    await expect(page.getByRole("button", { name: "확인", exact: true })).toBeDisabled();
    await page
      .getByLabel("비밀번호 확인", { exact: true })
      .filter({ visible: true })
      .fill(nextPassword);
    const saved = page.waitForResponse(
      (r) => r.url() === api + "/api/v1/users/me" && r.request().method() === "PATCH",
    );
    await page.getByRole("button", { name: "확인", exact: true }).click();
    expect((await saved).status()).toBe(200);
    await expect(
      page.getByText(updatedEmail, { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await page.reload({ waitUntil: "networkidle" });
    await expect(
      page
        .getByLabel("내 정보")
        .getByText("수정된 합성 계정", { exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
    await expect(
      page.getByText("010-9876-5432", { exact: true }).filter({ visible: true }),
    ).toBeVisible();

    const refresh = await page.evaluate(() => localStorage.getItem("geumjeongyahak.refreshToken"));
    requireIsolation(refresh);
    const loggedOut = page.waitForResponse(
      (r) => r.url() === api + "/api/v1/auth/logout" && r.request().method() === "POST",
    );
    await page.getByLabel("내 정보").getByRole("button", { name: "로그아웃", exact: true }).click();
    expect((await loggedOut).status()).toBe(200);
    await expect(page).toHaveURL(site + "/");
    expect(
      await page.evaluate(() =>
        Boolean(
          localStorage.getItem("geumjeongyahak.accessToken") ||
          localStorage.getItem("geumjeongyahak.refreshToken"),
        ),
      ),
    ).toBe(false);
    expect((await apiRequest("POST", "auth/refresh", { refreshToken: refresh })).status).toBe(401);
    await page.goto(site + "/mypage");
    await expect(
      page.getByText("로그인이 필요한 페이지입니다.").filter({ visible: true }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "정보 수정" })).toHaveCount(0);

    await page.goto(site + "/login");
    expect(await signIn(page, updatedEmail, password)).toBe(401);
    await expect(
      page.getByText("입력하신 정보를 다시 확인해주세요.").filter({ visible: true }),
    ).toBeVisible();
    expect(await signIn(page, updatedEmail, nextPassword)).toBe(403);
    await expect(page).toHaveURL(/\/login/);
    await page.goto(site + "/login", { waitUntil: "networkidle" });
    expect(await signIn(page, otherEmail, password)).toBe(200);
    await expect(page).toHaveURL(site + "/");
    await page.getByRole("banner").getByRole("button", { name: "로그아웃", exact: true }).click();
    await expect(
      page.getByRole("banner").getByRole("link", { name: "로그인", exact: true }),
    ).toBeVisible();
  } finally {
    await context.close();
    for (const id of owned) await apiRequest("DELETE", "users/" + id, undefined, admin);
  }
});
