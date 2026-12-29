import { test, expect, type BrowserContext, type Page } from "@playwright/test";

const site = "http://127.0.0.1:3003";
const api = "http://127.0.0.1:18081";
const widths = [390, 768, 769, 1440];

async function isolate(context: BrowserContext) {
  const writes: string[] = [];
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (
      url.origin === api &&
      url.pathname === "/api/v1/auth/signup" &&
      ["OPTIONS", "POST"].includes(request.method())
    ) {
      const headers = {
        "access-control-allow-origin": site,
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers": "content-type, accept",
      };
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      writes.push(request.method() + " " + url.pathname);
      return route.fulfill({ status: 201, headers, json: { message: "synthetic" } });
    }
    if (
      url.origin === site &&
      ["GET", "HEAD"].includes(request.method()) &&
      (url.pathname !== "/_next/image" || /^\/(?!\/)/.test(url.searchParams.get("url") ?? ""))
    )
      return route.continue();
    return route.abort("blockedbyclient");
  });
  await context.routeWebSocket("**/*", (socket) => socket.close());
  return writes;
}

async function verificationHeader(page: Page, width: number) {
  await expect(page.getByText("메일함을 확인해 주세요")).toBeVisible();
  const header = page.locator("header").first();
  if (width <= 768) await expect(header).toBeHidden();
  else {
    await expect(header).toBeVisible();
    await expect(header).toHaveCSS("background-color", "rgb(248, 248, 248)");
  }
}

for (const width of widths) {
  test(`email verification direct and reload at ${width}px`, async ({ page, context }) => {
    await isolate(context);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/auth/email-verification");
    await verificationHeader(page, width);
    await page.reload();
    await verificationHeader(page, width);
    await page.goto("/auth/password-reset");
    const header = page.locator("header").first();
    await expect(header).toBeVisible();
    await expect(header).toHaveCSS("background-color", "rgb(248, 248, 248)");
    await header.getByRole("link", { name: "기관 정보" }).hover();
    await expect(header).toHaveCSS("background-color", "rgb(136, 205, 90)");
    await expect(page.getByRole("link", { name: "연혁" })).toBeVisible();
    await page.mouse.move(0, 899);
    await expect(header).toHaveCSS("background-color", "rgb(248, 248, 248)");
  });
}

for (const width of [390, 1440]) {
  test(`registration client transition and return at ${width}px`, async ({ page, context }) => {
    const writes = await isolate(context);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/auth/password-reset");
    await page.getByRole("button", { name: "로그인", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole("link", { name: "회원가입" }).click();
    await expect(page).toHaveURL(/\/register$/);
    const prefix = width <= 768 ? "mobile-register" : "register";
    await page.locator("#" + prefix + "-email").fill("member@example.invalid");
    await page.locator("#" + prefix + "-password").fill("synthetic-password");
    await page.locator("#" + prefix + "-confirm-password").fill("synthetic-password");
    await page.locator("#" + prefix + "-name").fill("합성 회원");
    if (width <= 768) {
      // Native mobile date picker is outside the headless page.
      await page.locator('input[name="birthDate"][aria-hidden="true"]').evaluate((element) => {
        const input = element as HTMLInputElement;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
          input,
          "1990-01-01",
        );
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
    } else {
      await page.locator("#register-birth-date").fill("1990-01-01");
    }
    await page.getByRole("button", { name: "회원가입", exact: true }).click();
    await expect(page).toHaveURL(/\/auth\/email-verification$/);
    await verificationHeader(page, width);
    expect(writes).toEqual(["POST /api/v1/auth/signup"]);
    await page.goBack();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole("link", { name: "비밀번호를 잊으셨나요?" }).click();
    await expect(page).toHaveURL(/\/auth\/password-reset$/);
    await expect(page.locator("header").first()).toBeVisible();
  });
}
