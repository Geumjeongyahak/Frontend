import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
const storageKey = "geumjeongyahak:pwa-notifications";

type WorkerClients = {
  matchAll(options: {
    type: string;
    includeUncontrolled: boolean;
  }): Promise<{ url: string; postMessage(message: unknown): void }[]>;
};

test("local service worker controls the page and delivers one synthetic inbox message", async ({
  browser,
}) => {
  verifyStack();
  const token = await login("admin@example.test");
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "allow",
  });

  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  await context.addInitScript(
    ({ site, token }) => {
      if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
    },
    { site, token },
  );

  try {
    const page = await context.newPage();
    await page.routeWebSocket("**/*", (socket) => socket.close());
    await page.goto(site);
    await expect(page.getByText("안녕하세요,", { exact: true })).toBeVisible();

    const registration = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      return { scope: registration.scope, script: registration.active?.scriptURL };
    });
    expect(registration).toEqual({ scope: site + "/", script: site + "/sw.js" });

    await page.reload();
    await expect
      .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL))
      .toBe(site + "/sw.js");
    await expect(page.getByText("안녕하세요,", { exact: true })).toBeVisible();
    const updatedScript = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
      return registration.active?.scriptURL;
    });
    expect(updatedScript).toBe(site + "/sw.js");
    expect(await page.evaluate(() => Notification.permission)).not.toBe("granted");

    const id = randomUUID();
    const body = "격리 알림 " + id;
    const payload = {
      notification: { title: "검증 알림", body },
      data: {
        notificationId: id,
        category: "검증",
        targetUrl: "/info/history",
        receivedAt: new Date().toISOString(),
      },
    };
    const worker = context.serviceWorkers().find((worker) => worker.url() === site + "/sw.js");
    requireIsolation(worker);
    // Deliver the worker's message envelope without requesting push permission or external services.
    const recipients = await worker.evaluate(async (payload) => {
      const clients = (self as unknown as { clients: WorkerClients }).clients;
      const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
      const page = windows.filter((window) => window.url === location.origin + "/");
      page.forEach((window) => window.postMessage({ type: "PWA_NOTIFICATION_RECEIVED", payload }));
      return page.length;
    }, payload);
    expect(recipients).toBe(1);

    const stored = () =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? "[]") as unknown[],
        storageKey,
      );
    await expect.poll(stored).toEqual([
      {
        id,
        title: "검증 알림",
        body,
        category: "검증",
        targetUrl: "/info/history",
        receivedAt: payload.data.receivedAt,
        read: false,
      },
    ]);
    const bell = page.getByRole("button", { name: "알림함 열기" });
    await expect(bell.getByText("1", { exact: true })).toBeVisible();
    await bell.click();
    await expect(page).toHaveURL(site + "/notifications");
    const card = page.getByRole("button", { name: new RegExp(body) });
    await expect(card).toBeVisible();
    await expect.poll(stored).toEqual([expect.objectContaining({ id, read: true })]);
    await card.click();
    await expect(page).toHaveURL(site + "/info/history");
    await expect(page.getByRole("heading", { name: "연혁", exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});
