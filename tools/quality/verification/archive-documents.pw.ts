import { randomUUID } from "node:crypto";
import http from "node:http";
import { expect, test } from "@playwright/test";
import { archiveDocumentConfigs } from "../../../config/archiveDocuments";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
const attachment = Buffer.from("합성 자료실 검증 첨부", "utf8");

async function write<T>(method: string, path: string, token: string, body?: object) {
  const result = await apiRequest(method, path, body, token);
  expect([200, 201], method + " " + path + " returned " + result.status).toContain(result.status);
  return result.data as T;
}

async function read<T>(path: string, token: string) {
  const result = await apiRequest("GET", path, undefined, token);
  expect(result.status, "GET " + path).toBe(200);
  return result.data as T;
}

// Synthetic attachment stays in memory. Direct loopback HTTP never follows redirects.
function attach(channelId: number, postId: number, token: string): Promise<string> {
  const boundary = "----isolated-" + randomUUID();
  const payload = Buffer.concat([
    Buffer.from(
      "--" +
        boundary +
        '\r\nContent-Disposition: form-data; name="file"; filename="synthetic.txt"\r\nContent-Type: text/plain\r\n\r\n',
    ),
    attachment,
    Buffer.from("\r\n--" + boundary + "--\r\n"),
  ]);
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: "127.0.0.1",
        port: 18080,
        path: "/api/v1/channels/" + channelId + "/posts/" + postId + "/attachments",
        method: "POST",
        agent: false,
        timeout: 10000,
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "multipart/form-data; boundary=" + boundary,
          "Content-Length": payload.length,
        },
      },
      (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () => {
          if (response.statusCode !== 200) {
            reject(new Error("Synthetic attachment returned " + response.statusCode));
            return;
          }
          try {
            const file = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { fileId: string };
            requireIsolation(file.fileId);
            resolve(file.fileId);
          } catch {
            reject(new Error("Invalid synthetic attachment response"));
          }
        });
      },
    );
    request.on("timeout", () => request.destroy());
    request.on("error", () => reject(new Error("Isolated attachment upload unavailable")));
    request.end(payload);
  });
}

type Channel = { id: number; name: string; channelType: string; isActive: boolean };
type Scope = { id: number; name: string };
type Category = "handover" | "exam" | "forms";

test("archive document categories show published attachments and comments", async ({ browser }) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "archive-" + randomUUID() + "@example.test";
  await write("POST", "users", admin, {
    email,
    password: "BrowserOnly1!",
    name: "자료실검증교원",
    birthDate: "1990-01-01",
    role: "VOLUNTEER",
  });
  const teacher = await login(email);
  const classrooms = await read<{ content: Scope[] }>("classrooms?size=100", admin);
  const classroom = classrooms.content.find((item) => item.name === "테스트분반");
  const departments = await read<{ departments: Scope[] }>("departments", admin);
  const department =
    departments.departments[0] ??
    (await write<Scope>("POST", "departments", admin, {
      name: "자료검증부-" + randomUUID(),
      description: "합성 자료실 검증",
    }));
  requireIsolation(classroom && department);

  const channels = await read<Channel[]>("channels?isActive=true", admin);
  async function ensureChannel(name: string, channelType: "CUSTOM" | "RESOURCE") {
    const existing = channels.find(
      (channel) => channel.name === name && ["CUSTOM", "RESOURCE"].includes(channel.channelType),
    );
    return (
      existing ??
      (await write<Channel>("POST", "channels", admin, {
        name,
        channelType,
        accessLevel: "READ_WRITE",
        allowGuestRead: false,
        isActive: true,
      }))
    );
  }

  const cases: { category: Category; channel: Channel; scope?: "classroom" | "department" }[] = [
    {
      category: "handover",
      channel: await ensureChannel(classroom.name + " 인수인계서", "CUSTOM"),
      scope: "classroom",
    },
    {
      category: "handover",
      channel: await ensureChannel(department.name + " 인수인계서", "CUSTOM"),
      scope: "department",
    },
    { category: "exam", channel: await ensureChannel("시험 문제 자료", "RESOURCE") },
    { category: "forms", channel: await ensureChannel("서류 양식", "RESOURCE") },
  ];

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
    { site, token: teacher },
  );

  try {
    for (const { category, channel, scope } of cases) {
      const config = archiveDocumentConfigs[category];
      const title = "자료검증-" + randomUUID();
      const contentHtml = "<p>격리 자료실 검증 본문</p>";
      const draft = await write<{ id: number }>(
        "POST",
        "channels/" + channel.id + "/posts",
        teacher,
        {
          title,
          contentHtml,
          status: "DRAFT",
          allowComment: true,
        },
      );
      requireIsolation(Number.isSafeInteger(draft.id));
      const postPath = "channels/" + channel.id + "/posts/" + draft.id;
      const fileId = await attach(channel.id, draft.id, teacher);
      await write("PUT", postPath + "/publish", teacher, {
        title,
        contentHtml,
        allowComment: true,
      });
      const saved = await read<{ status: string; attachments: { fileId: string }[] }>(
        postPath,
        teacher,
      );
      expect(saved.status).toBe("PUBLISHED");
      expect(saved.attachments.map((file) => file.fileId)).toContain(fileId);

      await page.goto(site + config.listPath);
      await expect(page.getByRole("link", { name: config.writeLabel })).toBeVisible();
      if (scope) {
        const dropdowns = page.locator('button[aria-haspopup="listbox"]');
        await expect(dropdowns.nth(1)).toBeEnabled();
        await dropdowns.nth(0).click();
        await page
          .getByRole("option", { name: scope === "classroom" ? "반별" : "부서별", exact: true })
          .click();
        await dropdowns.nth(1).click();
        await page
          .getByRole("option", {
            name: scope === "classroom" ? classroom.name : department.name,
            exact: true,
          })
          .click();
      }
      await page.getByRole("textbox", { name: config.title + " 검색" }).fill(title);
      await page.getByRole("button", { name: "검색" }).click();
      await page.getByRole("link", { name: title, exact: true }).click();
      await expect(page).toHaveURL(
        site + config.listPath + "/" + draft.id + "?channelId=" + channel.id,
      );
      await expect(page.getByText(title, { exact: true })).toBeVisible();
      await expect(page.getByLabel("synthetic.txt 다운로드")).toBeVisible();

      const comment = "검증 댓글 " + randomUUID();
      await page.getByPlaceholder("내용", { exact: true }).fill(comment);
      const commentCreated = page.waitForResponse(
        (r) =>
          r.request().method() === "POST" && r.url() === api + "/api/v1/" + postPath + "/comments",
      );
      await page.getByRole("button", { name: "작성 완료" }).click();
      expect((await commentCreated).ok()).toBe(true);
      await expect(page.getByPlaceholder("내용", { exact: true })).toHaveValue("");
      await expect(page.getByText(comment, { exact: true })).toBeVisible();
      const comments = await read<{ content: string }[]>(postPath + "/comments", teacher);
      expect(comments.map((item) => item.content)).toContain(comment);

      await page.getByRole("link", { name: "목록", exact: true }).click();
      await page.getByRole("link", { name: config.writeLabel }).click();
      await expect(page).toHaveURL(site + config.listPath + "/new");
      await expect(page.getByText(config.writeTitle, { exact: true })).toBeVisible();

      if (scope === "department") continue;

      if (scope === "classroom") {
        const dropdowns = page.locator('button[aria-haspopup="listbox"]');
        await expect(dropdowns.nth(1)).toBeEnabled();
        await dropdowns.nth(0).click();
        await page.getByRole("option", { name: "반별", exact: true }).click();
        await dropdowns.nth(1).click();
        await page.getByRole("option", { name: classroom.name, exact: true }).click();
      }
      const writtenTitle = "화면작성검증-" + randomUUID();
      const writtenBody = "화면에서 입력한 자료실 본문";
      await page.getByRole("textbox", { name: "제목", exact: true }).fill(writtenTitle);
      const editor = page.locator('.toastui-editor-ww-container [contenteditable="true"]');
      await expect(editor).toBeVisible();
      await editor.fill(writtenBody);
      const created = page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url() === api + "/api/v1/channels/" + channel.id + "/posts",
      );
      await page.getByRole("button", { name: "작성 완료" }).click();
      const response = await created;
      expect(response.ok()).toBe(true);
      const createdPost = (await response.json()) as { id: number; channelId: number };
      requireIsolation(
        Number.isSafeInteger(createdPost.id) && createdPost.channelId === channel.id,
      );
      await expect(page).toHaveURL(
        site + config.listPath + "/" + createdPost.id + "?channelId=" + channel.id,
      );
      const persisted = await read<{ title: string; contentHtml: string; status: string }>(
        "channels/" + channel.id + "/posts/" + createdPost.id,
        teacher,
      );
      expect(persisted).toMatchObject({ title: writtenTitle, status: "PUBLISHED" });
      expect(persisted.contentHtml).toContain(writtenBody);
    }

    for (const category of ["exam", "forms"] as const) {
      const channel = cases.find((item) => item.category === category)?.channel;
      requireIsolation(channel);
      const prefix = "페이지검증-" + randomUUID();
      for (let index = 0; index < 10; index++) {
        await write("POST", "channels/" + channel.id + "/posts", teacher, {
          title: prefix + "-" + index,
          contentHtml: "<p>격리 페이지 검증</p>",
          status: "PUBLISHED",
          allowComment: true,
        });
      }
      const query = new URLSearchParams({
        channelId: String(channel.id),
        channelType: channel.channelType,
        title: prefix,
        size: "9",
      });
      const pageOfPosts = async (index: number) => {
        query.set("page", String(index));
        return read<{ content: { title: string }[]; totalPages: number }>(
          "posts?" + query.toString(),
          teacher,
        );
      };
      const first = await pageOfPosts(0);
      const second = await pageOfPosts(1);
      expect(first.totalPages).toBe(2);
      expect(first.content).toHaveLength(9);
      expect(second.content).toHaveLength(1);
      const config = archiveDocumentConfigs[category];
      await page.goto(site + config.listPath);
      await page.getByRole("textbox", { name: config.title + " 검색" }).fill(prefix);
      await page.getByRole("button", { name: "검색" }).click();
      await expect(
        page.getByRole("link", { name: first.content[0].title, exact: true }),
      ).toBeVisible();
      await page.getByRole("link", { name: "2", exact: true }).click();
      await expect(page).toHaveURL(site + config.listPath + "?page=2");
      await expect(
        page.getByRole("link", { name: second.content[0].title, exact: true }),
      ).toBeVisible();
    }
  } finally {
    await context.close();
  }
});
