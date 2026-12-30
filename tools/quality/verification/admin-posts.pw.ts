import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";

async function responseFor(page: Page, method: string, path: string, action: () => Promise<void>) {
  const pending = page.waitForResponse(
    (response) =>
      response.request().method() === method && response.url() === api + "/api/v1/" + path,
  );
  await action();
  const response = await pending;
  expect(response.ok(), method + " " + path + " returned " + response.status()).toBeTruthy();
  return response;
}

async function read<T>(path: string, token: string) {
  const result = await apiRequest("GET", path, undefined, token);
  expect(result.status, "GET " + path).toBe(200);
  return result.data as T;
}

test.use({ screenshot: "off", trace: "off", video: "off" });

test("MENU-posts admin filters, manages a post and verifies its comments and attachments", async ({
  browser,
}) => {
  test.setTimeout(180000);
  verifyStack();
  const admin = await login("admin@example.test");
  type Channel = { id: number; channelType: string; isActive: boolean };
  const channels = await read<Channel[]>("channels", admin);
  let notice = channels.find((channel) => channel.channelType === "NOTICE");
  let ownedChannel: number | undefined;
  let postPath: string | undefined;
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
  await page.addInitScript(
    ({ site, token }) => {
      if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
    },
    { site, token: admin },
  );
  try {
    if (!notice) {
      const created = await apiRequest(
        "POST",
        "channels",
        {
          name: "격리 관리자 공지 " + randomUUID(),
          channelType: "NOTICE",
          accessLevel: "READ_WRITE",
          allowGuestRead: false,
          isActive: true,
        },
        admin,
      );
      notice = created.data as Channel;
      requireIsolation([200, 201].includes(created.status) && Number.isSafeInteger(notice.id));
      ownedChannel = notice.id;
    }
    requireIsolation(notice.id > 0 && notice.isActive);
    const title = "관리자게시글-" + randomUUID();
    await page.goto(site + "/admin");
    const menu = page.getByRole("navigation", { name: "관리자 메뉴" });
    await menu.getByRole("button", { name: "게시글 관리", exact: true }).click();
    await expect(page.getByRole("heading", { name: "게시글 목록" })).toBeVisible();
    const category = page.getByLabel("게시글 1차 구분");
    await category.selectOption("board");
    await page.getByLabel("게시글 2차 구분").selectOption("NOTICE");
    await category.selectOption("event");
    await category.selectOption("all");
    await page.getByRole("button", { name: "게시글 작성", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "게시글 작성" });
    await expect(dialog.getByRole("button", { name: "게시글 작성" })).toBeDisabled();
    await dialog.getByLabel("채널 구분").selectOption("NOTICE");
    await dialog.getByLabel("제목").fill(title);
    const editor = dialog.locator('.toastui-editor-ww-container [contenteditable="true"]');
    await expect(editor).toBeVisible();
    await editor.fill("합성 관리자 게시글 본문");
    const created = await responseFor(page, "POST", "channels/" + notice.id + "/posts", () =>
      dialog.getByRole("button", { name: "게시글 작성" }).click(),
    );
    const post = (await created.json()) as { id: number; channelId: number };
    requireIsolation(Number.isSafeInteger(post.id) && post.id > 0 && post.channelId === notice.id);
    postPath = "channels/" + notice.id + "/posts/" + post.id;
    await expect(dialog).toBeHidden();
    await page.getByPlaceholder("제목 검색").fill(title);
    await page.getByRole("row").filter({ hasText: title }).click();
    const panel = page.locator('[aria-label="게시글 상세/수정"]');
    await expect(panel.getByText(title, { exact: true })).toBeVisible();
    await responseFor(page, "PUT", postPath + "/pin", () =>
      panel.getByRole("button", { name: "고정", exact: true }).click(),
    );
    await expect(panel.getByRole("button", { name: "고정 해제" })).toBeVisible();
    expect(await read<{ isPinned: boolean }>(postPath, admin)).toMatchObject({ isPinned: true });
    await panel.getByRole("button", { name: "수정", exact: true }).click();
    await panel.getByLabel("제목").fill(title + "-취소");
    await panel.getByRole("button", { name: "취소" }).click();
    await expect(panel.getByText(title, { exact: true })).toBeVisible();
    await panel.getByRole("button", { name: "수정", exact: true }).click();
    await panel.getByLabel("제목").fill(title + "-수정");
    await responseFor(page, "PUT", postPath, () =>
      panel.getByRole("button", { name: "저장" }).click(),
    );
    await expect(panel.getByText(title + "-수정", { exact: true })).toBeVisible();
    expect(await read<{ title: string }>(postPath, admin)).toMatchObject({
      title: title + "-수정",
    });

    // Attachment and comment controls are on the board detail/edit screens.
    await page.goto(site + "/staff/board/new?postId=" + post.id + "&channelId=" + notice.id);
    await expect(page.getByRole("textbox", { name: "제목", exact: true })).toHaveValue(
      title + "-수정",
    );
    await page.locator('input[type="file"]').setInputFiles({
      name: "admin-synthetic.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("합성 관리자 첨부"),
    });
    await page.getByRole("button", { name: "수정 완료" }).click();
    await expect(page).toHaveURL(site + "/staff/board/" + post.id + "?channelId=" + notice.id);
    await expect(page.getByLabel("admin-synthetic.txt 다운로드")).toBeVisible();
    expect(
      (await read<{ attachments: { originalName: string }[] }>(postPath, admin)).attachments,
    ).toContainEqual(expect.objectContaining({ originalName: "admin-synthetic.txt" }));

    const comment = "관리자댓글-" + randomUUID();
    await page.getByPlaceholder("내용", { exact: true }).fill(comment);
    await responseFor(page, "POST", postPath + "/comments", () =>
      page.getByRole("button", { name: "작성 완료" }).click(),
    );
    const commentBody = page.getByText(comment, { exact: true });
    await expect(commentBody).toBeVisible();
    const saved = (
      await read<{ id: number; content: string }[]>(postPath + "/comments", admin)
    ).find((row) => row.content === comment);
    expect(saved).toBeDefined();
    const commentGroup = commentBody.locator("../..");
    await commentGroup.getByRole("button", { name: "수정", exact: true }).click();
    await page
      .getByPlaceholder("내용", { exact: true })
      .last()
      .fill(comment + "-수정");
    await responseFor(page, "PUT", postPath + "/comments/" + saved!.id, () =>
      page.getByRole("button", { name: "수정 완료" }).click(),
    );
    await expect(page.getByText(comment + "-수정", { exact: true })).toBeVisible();
    expect(await read<{ content: string }[]>(postPath + "/comments", admin)).toContainEqual(
      expect.objectContaining({ content: comment + "-수정" }),
    );

    await page.getByRole("link", { name: "수정", exact: true }).click();
    await page.getByRole("button", { name: "admin-synthetic.txt 삭제" }).click();
    await page.getByRole("button", { name: "수정 완료" }).click();
    await expect(page).toHaveURL(site + "/staff/board/" + post.id + "?channelId=" + notice.id);
    expect((await read<{ attachments: unknown[] }>(postPath, admin)).attachments).toEqual([]);
    await page.goto(site + "/admin");
    await page
      .getByRole("navigation", { name: "관리자 메뉴" })
      .getByRole("button", { name: "게시글 관리", exact: true })
      .click();
    await page.getByPlaceholder("제목 검색").fill(title + "-수정");
    await page
      .getByRole("row")
      .filter({ hasText: title + "-수정" })
      .click();
    await expect(panel.getByText(title + "-수정", { exact: true })).toBeVisible();
    await panel.getByRole("button", { name: "삭제", exact: true }).click();
    await responseFor(page, "DELETE", postPath, () =>
      page
        .getByRole("dialog", { name: "게시글 삭제" })
        .getByRole("button", { name: "확인" })
        .click(),
    );
    expect((await apiRequest("GET", postPath, undefined, admin)).status).toBe(404);
    postPath = undefined;
  } finally {
    await context.close();
    if (postPath) await apiRequest("DELETE", postPath, undefined, admin);
    if (ownedChannel) await apiRequest("DELETE", "channels/" + ownedChannel, undefined, admin);
  }
});
