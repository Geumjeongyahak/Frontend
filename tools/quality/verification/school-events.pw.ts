import { randomUUID } from "node:crypto";
import { expect, test, type Browser } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aXcAAAAASUVORK5CYII=",
  "base64",
);

async function request<T>(method: string, path: string, token: string, body?: object) {
  const result = await apiRequest(method, path, body, token);
  expect([200, 201, 204], method + " " + path).toContain(result.status);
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
  await page.routeWebSocket("**/*", (socket) => socket.close());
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

test("school event publishing, images, attachments and public permissions", async ({ browser }) => {
  test.setTimeout(180000);
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "events-" + randomUUID() + "@example.test";
  await request("POST", "users", admin, {
    email,
    password: "BrowserOnly1!",
    name: "행사검증교원",
    birthDate: "1990-01-01",
    role: "VOLUNTEER",
  });
  const teacher = await login(email);
  type Channel = { id: number; channelType: string; isDefault?: boolean };
  const channels = await request<Channel[]>(
    "GET",
    "channels?channelType=EVENT&isActive=true",
    admin,
  );
  let channel =
    channels.find((item) => item.channelType === "EVENT" && item.isDefault) ??
    channels.find((item) => item.channelType === "EVENT");
  if (channel) {
    await request("PUT", "channels/" + channel.id, admin, {
      accessLevel: "READ_WRITE",
      allowGuestRead: true,
      isActive: true,
    });
  } else {
    channel = await request<Channel>("POST", "channels", admin, {
      name: "행사 정보",
      channelType: "EVENT",
      accessLevel: "READ_WRITE",
      allowGuestRead: true,
      isDefault: true,
      isActive: true,
    });
  }
  requireIsolation(Number.isSafeInteger(channel.id));
  const channelId = channel.id;
  const adminSession = await session(browser, admin);
  const teacherSession = await session(browser, teacher);
  const guest = await session(browser);
  try {
    const page = adminSession.page;
    await page.goto(site + "/info/events");
    await page.getByRole("link", { name: "행사 정보 추가하기" }).click();
    await expect(page).toHaveURL(site + "/info/events/new");
    const title = "격리행사-" + randomUUID();
    await page.getByRole("textbox", { name: "제목", exact: true }).fill(title);
    const editor = page.locator('.toastui-editor-ww-container [contenteditable="true"]');
    await expect(editor).toBeVisible();
    await editor.fill("합성 행사 본문");
    await page.getByRole("button", { name: "Insert image", exact: true }).click();
    await page.locator("#toastuiImageFileInput").setInputFiles({
      name: "synthetic.png",
      mimeType: "image/png",
      buffer: png,
    });
    await page.locator("#toastuiAltTextInput").fill("합성 행사 사진");
    let imageRequests = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url() === api + "/api/v1/files/images/posts") {
        imageRequests++;
      }
    });
    const imageUpload = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url() === api + "/api/v1/files/images/posts",
    );
    await page.locator(".toastui-editor-ok-button").click();
    const uploaded = await imageUpload;
    expect(uploaded.ok()).toBe(true);
    const image = (await uploaded.json()) as { url?: string };
    requireIsolation(typeof image.url === "string" && image.url.length > 0);
    const imageUrl = image.url;
    await expect
      .poll(() =>
        editor
          .locator("img")
          .evaluateAll(
            (images, url) => images.filter((element) => element.getAttribute("src") === url).length,
            imageUrl,
          ),
      )
      .toBe(1);
    expect(imageRequests).toBe(1);
    await page.locator('input[type="file"][name="files"]').setInputFiles({
      name: "synthetic.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("합성 행사 첨부"),
    });
    const published = page.waitForResponse(
      (response) =>
        response.request().method() === "PUT" &&
        response.url().startsWith(api + "/api/v1/channels/" + channelId + "/posts/") &&
        response.url().endsWith("/publish"),
    );
    await page.getByRole("button", { name: "작성 완료" }).click();
    const response = await published;
    expect(response.ok()).toBe(true);
    const post = (await response.json()) as { id: number; channelId: number };
    requireIsolation(Number.isSafeInteger(post.id) && post.channelId === channelId);
    const path = "channels/" + channelId + "/posts/" + post.id;
    const detail = site + "/info/events/" + post.id + "?channelId=" + channelId;
    await expect(page).toHaveURL(detail);
    type Post = {
      title: string;
      contentHtml: string;
      thumbnailUrl?: string;
      attachments: { originalName: string }[];
    };
    const saved = await request<Post>("GET", path, admin);
    expect(saved.title).toBe(title);
    expect(saved.contentHtml).toContain("합성 행사 본문");
    expect(saved.contentHtml).toContain("<img");
    expect(saved.thumbnailUrl).toBe(imageUrl);
    expect(saved.attachments.map((file) => file.originalName)).toContain("synthetic.txt");
    await expect(page.getByLabel("synthetic.txt 다운로드")).toBeVisible();

    await guest.page.goto(site + "/info/events");
    await expect(guest.page.getByRole("link", { name: "행사 정보 추가하기" })).toHaveCount(0);
    await guest.page.getByRole("textbox", { name: "행사 정보 검색" }).fill(title);
    await guest.page.getByRole("button", { name: "검색" }).click();
    await guest.page.getByRole("link").filter({ hasText: title }).click();
    await expect(guest.page).toHaveURL(detail);
    await expect(guest.page.getByLabel("synthetic.txt 다운로드")).toBeVisible();
    await expect(guest.page.getByRole("link", { name: "수정", exact: true })).toHaveCount(0);
    await expect(guest.page.getByRole("button", { name: "삭제", exact: true })).toHaveCount(0);
    await guest.page.goto(site + "/info/events/new");
    await expect(guest.page.getByText("로그인 후 행사 정보를 작성할 수 있습니다.")).toBeVisible();
    await expect(guest.page.getByRole("button", { name: "작성 완료" })).toBeDisabled();

    await teacherSession.page.goto(detail);
    await expect(teacherSession.page.getByLabel("synthetic.txt 다운로드")).toBeVisible();
    await expect(teacherSession.page.getByRole("link", { name: "수정", exact: true })).toHaveCount(
      0,
    );
    expect((await apiRequest("DELETE", path, undefined, teacher)).status).toBe(403);
    await teacherSession.page.goto(
      site + "/info/events/new?postId=" + post.id + "&channelId=" + channelId,
    );
    await expect(
      teacherSession.page.getByText("이 행사 정보를 수정할 권한이 없습니다."),
    ).toBeVisible();
    await expect(teacherSession.page.getByRole("button", { name: "수정 완료" })).toBeDisabled();

    await page.getByRole("link", { name: "수정", exact: true }).click();
    const editedTitle = title + "-수정";
    await page.getByRole("textbox", { name: "제목", exact: true }).fill(editedTitle);
    await page.getByRole("button", { name: "synthetic.txt 삭제" }).click();
    expect((await request<Post>("GET", path, admin)).attachments).toHaveLength(1);
    await page.getByRole("button", { name: "수정 완료" }).click();
    await expect(page).toHaveURL(detail);
    const edited = await request<Post>("GET", path, admin);
    expect(edited.title).toBe(editedTitle);
    expect(edited.contentHtml).toContain("<img");
    expect(edited.attachments).toEqual([]);
    await page.getByRole("button", { name: "삭제", exact: true }).click();
    await expect(page).toHaveURL(site + "/info/events");
    expect((await apiRequest("GET", path, undefined, admin)).status).toBe(404);
  } finally {
    await Promise.all([
      adminSession.context.close(),
      teacherSession.context.close(),
      guest.context.close(),
    ]);
  }
});

test("R12 event list applies the page parameter to published posts", async ({ browser }) => {
  test.setTimeout(180000);
  verifyStack();
  const admin = await login("admin@example.test");
  const suffix = randomUUID();
  const owned: number[] = [];
  let ownedChannel: number | undefined;
  let channelId: number | undefined;
  const viewer = await session(browser, admin);
  let failed = false;
  try {
    const channels = await request<{ id: number; channelType: string; isDefault?: boolean }[]>(
      "GET",
      "channels?channelType=EVENT&isActive=true",
      admin,
    );
    channelId = (
      channels.find((item) => item.channelType === "EVENT" && item.isDefault) ??
      channels.find((item) => item.channelType === "EVENT")
    )?.id;
    if (channelId === undefined) {
      const channel = await request<{ id: number }>("POST", "channels", admin, {
        name: "페이지검증-" + suffix,
        channelType: "EVENT",
        accessLevel: "READ_WRITE",
        allowGuestRead: true,
        isDefault: true,
        isActive: true,
      });
      channelId = channel.id;
      ownedChannel = channel.id;
    }
    requireIsolation(Number.isSafeInteger(channelId) && channelId > 0);
    const listPath = "posts?channelType=EVENT&channelId=" + channelId + "&status=PUBLISHED";
    const initial = await request<{ content: unknown[] }>(
      "GET",
      listPath + "&page=0&size=6",
      admin,
    );
    requireIsolation(Array.isArray(initial.content) && initial.content.length === 0);
    for (let index = 0; index < 7; index++) {
      const title = "페이지검증-" + suffix + "-" + index;
      const draft = await request<{ id: number }>(
        "POST",
        "channels/" + channelId + "/posts",
        admin,
        {
          title,
          contentHtml: "<p>합성 행사</p>",
          status: "DRAFT",
        },
      );
      requireIsolation(Number.isSafeInteger(draft.id) && draft.id > 0);
      owned.push(draft.id);
      await request("PUT", "channels/" + channelId + "/posts/" + draft.id + "/publish", admin, {
        title,
        contentHtml: "<p>합성 행사</p>",
      });
    }
    const first = await request<{ content: { title: string }[] }>(
      "GET",
      listPath + "&page=0&size=6",
      admin,
    );
    const second = await request<{ content: { title: string }[] }>(
      "GET",
      listPath + "&page=1&size=6",
      admin,
    );
    expect(first.content).toHaveLength(6);
    expect(second.content).toHaveLength(1);
    await viewer.page.goto(site + "/info/events");
    for (const item of first.content)
      await expect(viewer.page.getByRole("link").filter({ hasText: item.title })).toBeVisible();
    await viewer.page.getByRole("button", { name: "다음 페이지" }).click();
    await expect(viewer.page).toHaveURL(site + "/info/events?page=2");
    await expect(viewer.page.getByRole("button", { name: "2", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    for (const item of second.content)
      await expect(viewer.page.getByRole("link").filter({ hasText: item.title })).toBeVisible();
    for (const item of first.content)
      await expect(viewer.page.getByRole("link").filter({ hasText: item.title })).toHaveCount(0);
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    await viewer.context.close();
    const cleanup: string[] = [];
    for (const path of [
      ...owned.map((id) => "channels/" + channelId + "/posts/" + id),
      ...(ownedChannel ? ["channels/" + ownedChannel] : []),
    ]) {
      const result = await apiRequest("DELETE", path, undefined, admin);
      if (result.status < 200 || result.status >= 300) cleanup.push(path + ": " + result.status);
    }
    if (failed && cleanup.length)
      test.info().annotations.push({ type: "cleanup", description: cleanup.join(", ") });
    else if (!failed) expect(cleanup, "synthetic cleanup").toEqual([]);
  }
});
