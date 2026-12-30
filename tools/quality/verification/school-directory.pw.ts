import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";

async function read<T>(path: string, token: string) {
  const result = await apiRequest("GET", path, undefined, token);
  expect(result.status, "GET " + path).toBe(200);
  return result.data as T;
}

async function create<T>(path: string, token: string, body: object) {
  const result = await apiRequest("POST", path, body, token);
  expect([200, 201], "POST " + path).toContain(result.status);
  return result.data as T;
}

test("school rules and class contacts respect staff roles", async ({ browser }) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const suffix = randomUUID();
  const students = await read<{ name: string; classrooms: { id: number; name: string }[] }[]>(
    "students",
    admin,
  );
  const classroom = students
    .find((student) => student.name === "테스트학생")
    ?.classrooms.find((item) => item.name === "테스트분반");
  requireIsolation(classroom && Number.isSafeInteger(classroom.id));

  const channels = await read<{ id: number; name: string; channelType: string }[]>(
    "channels?channelType=GUIDE&name=" + encodeURIComponent("교칙") + "&isActive=true",
    admin,
  );
  const matching = channels.filter(
    (item) => item.name.trim() === "교칙" && item.channelType === "GUIDE",
  );
  requireIsolation(matching.length <= 1);
  let createdChannel: number | undefined;
  let createdUser: number | undefined;
  let createdPost: number | undefined;
  let channelId: number | undefined = matching[0]?.id;
  const context = await browser.newContext({
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
  });
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  async function session(token: string) {
    const page = await context.newPage();
    await page.routeWebSocket("**/*", (ws) => ws.close());
    await page.addInitScript(
      ({ site, token }) => {
        if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
      },
      { site, token },
    );
    return page;
  }
  try {
    if (channelId === undefined) {
      const channel = await create<{ id: number }>("channels", admin, {
        name: "교칙",
        channelType: "GUIDE",
        accessLevel: "READ_ONLY",
        isActive: true,
        allowGuestRead: false,
        isDefault: false,
      });
      channelId = channel.id;
      createdChannel = channel.id;
    }
    requireIsolation(Number.isSafeInteger(channelId));
    const postsPath = "channels/" + channelId + "/posts";
    const posts = await read<{ content: unknown[] }>(
      postsPath + "?status=PUBLISHED&page=0&size=1",
      admin,
    );
    // This screen edits the first published post, so never overwrite existing content.
    requireIsolation(Array.isArray(posts.content) && posts.content.length === 0);

    const email = "directory-" + suffix + "@example.test";
    const teacherName = "검증교원-" + suffix.slice(0, 8);
    const user = await create<{ id: number }>("users", admin, {
      email,
      password: "BrowserOnly1!",
      name: teacherName,
      birthDate: "1990-01-01",
      role: "VOLUNTEER",
      classroomId: classroom.id,
      phoneNumber: "010-1234-5678",
    });
    createdUser = user.id;
    const teacher = await login(email);
    const text = "격리 교칙 " + suffix;
    const page = await session(admin);
    await page.goto(site + "/staff/archive/school-rules", { waitUntil: "networkidle" });
    await expect(page.getByText("등록된 교칙이 없습니다.")).toBeVisible();
    await page.getByRole("button", { name: "편집", exact: true }).click();
    const editor = page.locator(".toastui-editor-ww-container [contenteditable='true']");
    await expect(editor).toBeVisible();
    await editor.fill(text);
    const saved = page.waitForResponse(
      (r) =>
        r.request().method() === "POST" && new URL(r.url()).pathname === "/api/v1/" + postsPath,
    );
    await page.getByRole("button", { name: "수정 완료", exact: true }).click();
    const response = await saved;
    expect(response.status()).toBe(201);
    const post = (await response.json()) as { id: number };
    requireIsolation(Number.isSafeInteger(post.id));
    createdPost = post.id;
    const detail = await read<{ title: string; contentHtml: string; status: string }>(
      postsPath + "/" + post.id,
      admin,
    );
    expect(detail).toMatchObject({ title: "교칙", status: "PUBLISHED" });
    expect(detail.contentHtml).toContain(text);
    await expect(page.getByText(text, { exact: true })).toBeVisible();
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByText(text, { exact: true })).toBeVisible();

    const staff = await session(teacher);
    await staff.goto(site + "/staff/archive/school-rules", { waitUntil: "networkidle" });
    await expect(staff.getByText(text, { exact: true })).toBeVisible();
    await expect(staff.getByRole("button", { name: "편집", exact: true })).toHaveCount(0);

    const denied = await apiRequest(
      "PUT",
      postsPath + "/" + post.id,
      { title: "교칙", contentHtml: "<p>격리 교원 수정</p>" },
      teacher,
    );
    expect(denied.status).toBe(403);
    const unchanged = await read<{ title: string; contentHtml: string; status: string }>(
      postsPath + "/" + post.id,
      admin,
    );
    expect(unchanged).toMatchObject({
      title: detail.title,
      contentHtml: detail.contentHtml,
      status: detail.status,
    });
    expect((await apiRequest("GET", "teachers/contact-list", undefined, teacher)).status).toBe(200);
    await staff.goto(site + "/staff/archive/phone-book", { waitUntil: "networkidle" });
    const teachers = staff.getByRole("region", { name: "교사 연락망" });
    const studentGroup = staff.getByRole("region", { name: "학생 연락망" });
    const teacherClass = teachers.getByRole("button", { name: classroom.name, exact: true });
    const studentClass = studentGroup.getByRole("button", { name: classroom.name, exact: true });
    await expect(teacherClass).toHaveAttribute("aria-expanded", "false");
    await expect(studentClass).toHaveAttribute("aria-expanded", "false");
    await teacherClass.click();
    await expect(teachers.getByText(teacherName, { exact: true })).toBeVisible();
    await expect(teachers.getByText("010-1234-5678", { exact: true }).first()).toBeVisible();
    await studentClass.click();
    await expect(studentGroup.getByText("테스트학생", { exact: true })).toBeVisible();
    await studentClass.click();
    await expect(studentGroup.getByText("테스트학생", { exact: true })).toHaveCount(0);
    await expect(teacherClass).toHaveAttribute("aria-expanded", "true");
  } finally {
    await context.close();
    if (createdPost && channelId)
      await apiRequest(
        "DELETE",
        "channels/" + channelId + "/posts/" + createdPost,
        undefined,
        admin,
      );
    if (createdChannel) await apiRequest("DELETE", "channels/" + createdChannel, undefined, admin);
    if (createdUser) await apiRequest("DELETE", "users/" + createdUser, undefined, admin);
  }
});

test("D07 empty contact queries show an empty state", async ({ browser }) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "directory-empty-" + randomUUID() + "@example.test";
  const user = await create<{ id: number }>("users", admin, {
    email,
    password: "BrowserOnly1!",
    name: "빈연락망검증교원",
    birthDate: "1990-01-01",
    role: "VOLUNTEER",
  });
  requireIsolation(Number.isSafeInteger(user.id) && user.id > 0);
  try {
    const teacher = await login(email);
    const context = await browser.newContext({ serviceWorkers: "block" });
    await context.route("**/*", (route) =>
      [site, api].includes(new URL(route.request().url()).origin)
        ? route.continue()
        : route.abort(),
    );
    const page = await context.newPage();
    await page.routeWebSocket("**/*", (socket) => socket.close());
    await page.addInitScript(
      ({ site, teacher }) => {
        if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", teacher);
      },
      { site, teacher },
    );
    try {
      // Keep the real authorization response, then supply an empty synthetic directory.
      await page.route("**/api/v1/teachers/contact-list*", async (route) => {
        if (new URL(route.request().url()).origin !== api) return route.abort();
        const response = await route.fetch({ maxRedirects: 0 });
        expect(response.status()).toBe(200);
        await route.fulfill({ response, json: [] });
      });
      await page.route("**/api/v1/classrooms*", async (route) => {
        if (new URL(route.request().url()).origin !== api) return route.abort();
        const response = await route.fetch({ maxRedirects: 0 });
        expect(response.status()).toBe(200);
        await route.fulfill({ response, json: { content: [] } });
      });
      const teacherResponse = page.waitForResponse(
        (r) => new URL(r.url()).pathname === "/api/v1/teachers/contact-list",
      );
      const classroomResponse = page.waitForResponse(
        (r) => new URL(r.url()).pathname === "/api/v1/classrooms",
      );
      await page.goto(site + "/staff/archive/phone-book");
      expect(await (await teacherResponse).json()).toEqual([]);
      expect(await (await classroomResponse).json()).toEqual({ content: [] });
      const teachers = page.getByRole("region", { name: "교사 연락망" });
      const students = page.getByRole("region", { name: "학생 연락망" });
      await expect(teachers).toBeVisible();
      await expect(students).toBeVisible();
      await expect(teachers.getByRole("button")).toHaveCount(0);
      await expect(students.getByRole("button")).toHaveCount(0);
      // Empty-state messages are required even when both result lists are empty.
      await expect.soft(teachers.getByText(/연락망.*없/)).toBeVisible();
      await expect.soft(students.getByText(/연락망.*없/)).toBeVisible();
    } finally {
      await context.close();
    }
  } finally {
    const removed = await apiRequest("DELETE", "users/" + user.id, undefined, admin);
    expect(removed.status, "synthetic teacher cleanup").toBeGreaterThanOrEqual(200);
    expect(removed.status, "synthetic teacher cleanup").toBeLessThan(300);
  }
});
