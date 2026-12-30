import { randomUUID } from "node:crypto";
import { expect, test, type Browser } from "@playwright/test";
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

test.use({ screenshot: "off", trace: "off", video: "off" });

test("staff board permissions, publishing, attachment and comments", async ({ browser }) => {
  test.setTimeout(180000);
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "board-" + randomUUID() + "@example.test";
  await write("POST", "users", admin, {
    email,
    password: "BrowserOnly1!",
    name: "게시판검증교원",
    birthDate: "1990-01-01",
    role: "VOLUNTEER",
  });
  const teacher = await login(email);
  type Channel = { id: number; channelType: string };
  const channels = await read<Channel[]>("channels", admin);
  const notice = channels.find((channel) => channel.channelType === "NOTICE");
  if (notice) {
    await write("PUT", "channels/" + notice.id, admin, {
      accessLevel: "READ_WRITE",
      allowGuestRead: true,
      isActive: true,
    });
  } else {
    await write("POST", "channels", admin, {
      name: "격리 게시판 공지",
      channelType: "NOTICE",
      accessLevel: "READ_WRITE",
      allowGuestRead: true,
      isActive: true,
    });
  }
  const current = await read<Channel[]>("channels", admin);
  const channel = current.find((item) => item.channelType === "NOTICE");
  requireIsolation(channel);
  const channelId = channel.id;
  const adminSession = await session(browser, admin);
  const teacherSession = await session(browser, teacher);
  const guestSession = await session(browser);
  try {
    async function publish(
      page: typeof adminSession.page,
      title: string,
      pinned: boolean,
      withFile: boolean,
    ) {
      await page.goto(site + "/staff/board/new");
      const dropdowns = page.locator('button[aria-haspopup="listbox"]');
      await dropdowns.nth(0).click();
      await page.getByRole("option", { name: "공지사항", exact: true }).click();
      await page.getByRole("textbox", { name: "제목", exact: true }).fill(title);
      const editor = page.locator('.toastui-editor-ww-container [contenteditable="true"]');
      await expect(editor).toBeVisible();
      await editor.fill("합성 게시판 본문");
      const pin = page.getByRole("checkbox", { name: "게시물 고정" });
      if (pinned) await pin.check();
      else await expect(pin).toHaveCount(0);
      if (withFile) {
        await page.locator('input[type="file"]').setInputFiles({
          name: "synthetic.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("합성 게시판 첨부"),
        });
      }
      const responsePromise = page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url() === api + "/api/v1/channels/" + channelId + "/posts",
      );
      await page.getByRole("button", { name: "작성 완료" }).click();
      const response = await responsePromise;
      expect(response.ok()).toBe(true);
      const post = (await response.json()) as { id: number; channelId: number };
      requireIsolation(Number.isSafeInteger(post.id) && post.channelId === channelId);
      await expect(page).toHaveURL(site + "/staff/board/" + post.id + "?channelId=" + channelId);
      return post.id;
    }

    const adminTitle = "관리자공지-" + randomUUID();
    const adminPost = await publish(adminSession.page, adminTitle, true, false);
    const adminPath = "channels/" + channelId + "/posts/" + adminPost;
    expect(await read<{ isPinned: boolean }>(adminPath, admin)).toMatchObject({ isPinned: true });
    const teacherPage = teacherSession.page;
    await teacherPage.goto(site + "/staff/board/" + adminPost + "?channelId=" + channelId);
    await expect(teacherPage.getByText(adminTitle, { exact: true })).toBeVisible();
    await expect(teacherPage.getByRole("link", { name: "수정", exact: true })).toHaveCount(0);
    expect((await apiRequest("DELETE", adminPath, undefined, teacher)).status).toBe(403);

    const title = "교원게시글-" + randomUUID();
    const postId = await publish(teacherPage, title, false, true);
    const postPath = "channels/" + channelId + "/posts/" + postId;
    const saved = await read<{ attachments: { originalName: string }[]; isPinned: boolean }>(
      postPath,
      teacher,
    );
    expect(saved.isPinned).toBe(false);
    expect(saved.attachments.map((file) => file.originalName)).toContain("synthetic.txt");
    await expect(teacherPage.getByLabel("synthetic.txt 다운로드")).toBeVisible();

    const comment = "검증 댓글-" + randomUUID();
    await teacherPage.getByPlaceholder("내용", { exact: true }).fill(comment);
    const commented = teacherPage.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url() === api + "/api/v1/" + postPath + "/comments",
    );
    await teacherPage.getByRole("button", { name: "작성 완료" }).click();
    expect((await commented).ok()).toBe(true);
    await expect(teacherPage.getByPlaceholder("내용", { exact: true })).toHaveValue("");
    await expect(teacherPage.getByText(comment, { exact: true })).toBeVisible();
    expect(
      (await read<{ content: string }[]>(postPath + "/comments", teacher)).map(
        (item) => item.content,
      ),
    ).toContain(comment);

    await teacherPage.getByRole("link", { name: "수정", exact: true }).click();
    const writes: string[] = [];
    teacherPage.on("request", (r) => {
      if (["POST", "PUT", "PATCH", "DELETE"].includes(r.method()) && r.url().includes("/posts/"))
        writes.push(r.method());
    });
    await teacherPage.getByRole("button", { name: "synthetic.txt 삭제" }).click();
    await teacherPage.getByRole("link", { name: "취소", exact: true }).click();
    await expect(teacherPage.getByLabel("synthetic.txt 다운로드")).toBeVisible();
    const retained = await read<{ attachments: { originalName: string }[] }>(postPath, teacher);
    expect(retained.attachments.map((file) => file.originalName)).toContain("synthetic.txt");
    await teacherPage.goto(
      site + "/staff/board/new?postId=" + adminPost + "&channelId=" + channelId,
      { waitUntil: "networkidle" },
    );
    await expect(teacherPage.getByRole("textbox", { name: "제목", exact: true })).toHaveValue(
      adminTitle,
    );
    await expect(teacherPage.getByRole("button", { name: "수정 완료" })).toBeDisabled();
    await expect(
      teacherPage.getByText("이 게시글을 수정할 권한이 없습니다.", { exact: true }),
    ).toBeVisible();
    expect(writes).toEqual([]);
    await teacherPage.goto(site + "/staff/board/new?postId=" + postId + "&channelId=" + channelId, {
      waitUntil: "networkidle",
    });
    const editedTitle = title + "-수정";
    await teacherPage.getByRole("textbox", { name: "제목", exact: true }).fill(editedTitle);
    await teacherPage.getByRole("button", { name: "synthetic.txt 삭제" }).click();
    const beforeSave = await read<{ attachments: { originalName: string }[] }>(postPath, teacher);
    expect(beforeSave.attachments.map((file) => file.originalName)).toContain("synthetic.txt");
    await teacherPage.getByRole("button", { name: "수정 완료" }).click();
    await expect(teacherPage).toHaveURL(
      site + "/staff/board/" + postId + "?channelId=" + channelId,
    );
    const edited = await read<{ title: string; attachments: unknown[] }>(postPath, teacher);
    expect(edited).toMatchObject({ title: editedTitle, attachments: [] });

    await teacherPage.goto(site + "/staff/board?type=NOTICE");
    await teacherPage.getByRole("textbox", { name: "게시글 검색" }).fill(editedTitle);
    await teacherPage.getByRole("button", { name: "검색" }).click();
    await teacherPage.getByRole("link", { name: editedTitle, exact: true }).click();
    await teacherPage.getByRole("button", { name: "삭제", exact: true }).first().click();
    await expect(teacherPage).toHaveURL(site + "/staff/board");
    expect((await apiRequest("GET", postPath, undefined, teacher)).status).toBe(404);

    await guestSession.page.goto(site + "/staff/board?type=NOTICE");
    await guestSession.page.getByRole("textbox", { name: "게시글 검색" }).fill(adminTitle);
    await guestSession.page.getByRole("button", { name: "검색" }).click();
    const noticeLink = guestSession.page.getByRole("link").filter({ hasText: adminTitle });
    await expect(noticeLink).toHaveAttribute(
      "href",
      "/staff/board/" + adminPost + "?channelId=" + channelId + "&public=1",
    );
    await noticeLink.click();
    await expect(guestSession.page.getByText(adminTitle, { exact: true })).toBeVisible();
    await expect(guestSession.page.getByRole("link", { name: "수정", exact: true })).toHaveCount(0);
    await expect(guestSession.page.getByPlaceholder("내용", { exact: true })).toHaveCount(0);

    for (let i = 0; i < 10; i++) {
      await write("POST", "channels/" + channelId + "/posts", admin, {
        title: "페이지-" + i + "-" + randomUUID(),
        contentHtml: "<p>합성 공지</p>",
        status: "PUBLISHED",
        allowComment: true,
        isPinned: false,
      });
    }
    const nextPage = guestSession.page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.origin === api &&
        url.pathname === "/api/v1/posts" &&
        url.searchParams.get("channelType") === "NOTICE" &&
        url.searchParams.get("page") === "1" &&
        url.searchParams.get("size") === "9" &&
        response.request().method() === "GET"
      );
    });
    await guestSession.page.goto(site + "/staff/board?type=NOTICE&page=2");
    const result = await nextPage;
    expect(result.ok()).toBe(true);
    const second = (await result.json()) as { content: { title: string }[] };
    expect(second.content.length).toBeGreaterThan(0);
    await expect(
      guestSession.page.getByRole("link").filter({ hasText: second.content[0].title }),
    ).toBeVisible();
  } finally {
    await Promise.all([
      adminSession.context.close(),
      teacherSession.context.close(),
      guestSession.context.close(),
    ]);
  }
});
