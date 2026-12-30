import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";

async function write<T>(method: string, path: string, token: string, body?: object) {
  const result = await apiRequest(method, path, body, token);
  expect([200, 201, 204], method + " " + path + " returned " + result.status).toContain(
    result.status,
  );
  return result.data as T;
}

async function read<T>(path: string, token: string) {
  const result = await apiRequest("GET", path, undefined, token);
  expect(result.status, "GET " + path).toBe(200);
  return result.data as T;
}

type Channel = { id: number; name: string; isActive: boolean; accessLevel: string };
type Post = { id: number; title: string; isPinned: boolean };

test("admin manages a synthetic channel and post, with denied access and failed save", async ({
  browser,
}) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "channel-" + randomUUID() + "@example.test";
  await write("POST", "users", admin, {
    email,
    password: "BrowserOnly1!",
    name: "채널검증교원",
    birthDate: "1990-01-01",
    role: "VOLUNTEER",
  });
  const teacher = await login(email);
  const name = "채널검증-" + randomUUID();
  const denied = await apiRequest(
    "POST",
    "channels",
    {
      name: name + "-거부",
      channelType: "CUSTOM",
      accessLevel: "READ_WRITE",
    },
    teacher,
  );
  expect(denied.status).toBe(403);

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
  await page.addInitScript(
    ({ site, token }) => {
      if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
    },
    { site, token: admin },
  );

  try {
    await page.goto(site + "/admin");
    const menu = page.getByRole("navigation", { name: "관리자 메뉴" });
    await menu.getByRole("button", { name: "채널 관리", exact: true }).click();
    await page.getByRole("button", { name: "신규 개설" }).click();
    const create = page.getByRole("dialog", { name: "채널 생성" });
    await create.getByLabel("이름", { exact: true }).fill(name);
    await create.getByLabel("설명", { exact: true }).fill("합성 채널");
    await create.getByRole("combobox", { name: "유형" }).selectOption("CUSTOM");
    await create.getByRole("combobox", { name: "접근 수준" }).selectOption("READ_WRITE");
    await create.getByLabel("게스트 읽기").uncheck();
    await create.getByLabel("기본 채널").uncheck();
    await create.getByLabel("활성", { exact: true }).check();
    const created = page.waitForResponse(
      (r) => r.url() === api + "/api/v1/channels" && r.request().method() === "POST",
    );
    await create.getByRole("button", { name: "생성", exact: true }).click();
    const response = await created;
    expect(response.ok()).toBeTruthy();
    const channel = (await response.json()) as Channel;
    requireIsolation(Number.isSafeInteger(channel.id) && channel.id > 0);
    const channelPath = "channels/" + channel.id;
    expect((await read<Channel>(channelPath, admin)).name).toBe(name);

    await page.getByPlaceholder("이름 검색").fill(name);
    await page.getByRole("row").filter({ hasText: name }).click();
    const channelPanel = page.locator('[aria-label="채널 상세/수정"]');
    await channelPanel.getByRole("button", { name: "수정" }).click();
    await channelPanel.getByLabel("설명", { exact: true }).fill("수정된 합성 채널");
    const channelUrl = api + "/api/v1/" + channelPath;
    await page.route(
      channelUrl,
      (route) =>
        route.request().method() === "PUT"
          ? route.fulfill({
              status: 503,
              headers: { "access-control-allow-origin": site },
              json: { message: "합성 채널 저장 실패" },
            })
          : route.continue(),
      { times: 1 },
    );
    const failed = page.waitForResponse(
      (r) => r.url() === channelUrl && r.request().method() === "PUT",
    );
    await channelPanel.getByRole("button", { name: "저장" }).click();
    expect((await failed).status()).toBe(503);
    await expect(page.getByText("합성 채널 저장 실패", { exact: true })).toBeVisible();
    await expect(channelPanel.getByRole("button", { name: "저장" })).toBeEnabled();
    await expect(channelPanel.getByLabel("설명", { exact: true })).toHaveValue("수정된 합성 채널");
    await expect(page.getByText("채널을 수정했습니다.", { exact: true })).toHaveCount(0);
    expect((await read<Channel & { description: string }>(channelPath, admin)).description).toBe(
      "합성 채널",
    );
    await channelPanel.getByRole("button", { name: "저장" }).click();
    await expect(channelPanel.getByRole("button", { name: "수정" })).toBeVisible();
    expect((await read<Channel & { description: string }>(channelPath, admin)).description).toBe(
      "수정된 합성 채널",
    );

    const title = "게시글검증-" + randomUUID();
    const post = await write<Post>("POST", channelPath + "/posts", admin, {
      title,
      contentHtml: "<p>합성 게시글</p>",
      status: "PUBLISHED",
      allowComment: true,
      isPinned: false,
    });
    requireIsolation(Number.isSafeInteger(post.id) && post.id > 0);
    const postPath = channelPath + "/posts/" + post.id;
    await menu.getByRole("button", { name: "게시글 관리", exact: true }).click();
    await page.getByPlaceholder("제목 검색").fill(title);
    await page.getByRole("row").filter({ hasText: title }).click();
    const postPanel = page.locator('[aria-label="게시글 상세/수정"]');
    await postPanel.getByRole("button", { name: "고정", exact: true }).click();
    await expect(postPanel.getByRole("button", { name: "고정 해제" })).toBeVisible();
    expect((await read<Post>(postPath, admin)).isPinned).toBe(true);
    await postPanel.getByRole("button", { name: "수정" }).click();
    await postPanel.getByLabel("제목", { exact: true }).fill(title + "-수정");
    await postPanel.getByRole("button", { name: "저장" }).click();
    await expect(postPanel.getByRole("button", { name: "수정" })).toBeVisible();
    expect((await read<Post>(postPath, admin)).title).toBe(title + "-수정");
    await postPanel.getByRole("button", { name: "삭제" }).click();
    await page
      .getByRole("dialog", { name: "게시글 삭제" })
      .getByRole("button", { name: "확인" })
      .click();
    await expect(postPanel).toBeHidden();
    await expect(page.getByRole("row").filter({ hasText: title })).toHaveCount(0);

    await menu.getByRole("button", { name: "채널 관리", exact: true }).click();
    await page.getByPlaceholder("이름 검색").fill(name);
    const row = page.getByRole("row").filter({ hasText: name });
    await row.click();
    await channelPanel.getByRole("button", { name: "수정" }).click();
    await channelPanel.getByRole("combobox", { name: "접근 수준" }).selectOption("READ_ONLY");
    await channelPanel.getByLabel("활성", { exact: true }).uncheck();
    await channelPanel.getByRole("button", { name: "저장" }).click();
    await expect(channelPanel.getByRole("button", { name: "수정" })).toBeVisible();
    const updated = await read<Channel>(channelPath, admin);
    expect(updated.isActive).toBe(false);
    expect(updated.accessLevel).toBe("READ_ONLY");
    await expect(row).toContainText("비활성");
    await channelPanel.getByRole("button", { name: "삭제" }).click();
    await page
      .getByRole("dialog", { name: "채널 삭제" })
      .getByRole("button", { name: "확인" })
      .click();
    await expect(row).toHaveCount(0);
    expect((await apiRequest("GET", channelPath, undefined, admin)).status).toBe(404);
  } finally {
    await context.close();
  }
});
