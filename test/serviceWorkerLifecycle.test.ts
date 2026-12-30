import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

type WorkerEvent = {
  data?: { type?: string; payload?: unknown; json?: () => unknown; text?: () => string };
  notification?: { close: () => void; data?: { url?: string } };
  waitUntil?: (promise: Promise<unknown>) => void;
};

function createWorker() {
  const handlers = new Map<string, (event: WorkerEvent) => void>();
  const postMessage = vi.fn();
  const claim = vi.fn(async () => undefined);
  const openWindow = vi.fn(async () => undefined);
  const showNotification = vi.fn(async () => undefined);
  const onBackgroundMessage = vi.fn<(callback: (value: unknown) => void) => void>();
  const initializeApp = vi.fn();
  const self = {
    addEventListener: (name: string, handler: (event: WorkerEvent) => void) =>
      handlers.set(name, handler),
    skipWaiting: vi.fn(),
    importScripts: vi.fn(),
    firebase: {
      apps: [],
      initializeApp,
      messaging: () => ({ onBackgroundMessage }),
    },
    clients: {
      claim,
      openWindow,
      matchAll: vi.fn(async () => [{ postMessage }]),
    },
    registration: { showNotification },
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self,
    Date,
  });
  function dispatch(name: string, event: WorkerEvent = {}) {
    const handler = handlers.get(name);
    if (!handler) throw new Error("Missing worker handler: " + name);
    const pending: Promise<unknown>[] = [];
    handler({ ...event, waitUntil: (promise) => pending.push(promise) });
    return Promise.all(pending);
  }
  return {
    self,
    dispatch,
    postMessage,
    claim,
    openWindow,
    showNotification,
    onBackgroundMessage,
    initializeApp,
  };
}

describe("service worker lifecycle", () => {
  it("installs and claims clients on activation", async () => {
    const worker = createWorker();
    await worker.dispatch("install");
    await worker.dispatch("activate");
    expect(worker.self.skipWaiting).toHaveBeenCalledOnce();
    expect(worker.claim).toHaveBeenCalledOnce();
  });

  it("initializes messaging once after receiving configuration", async () => {
    const worker = createWorker();
    const payload = { projectId: "synthetic-project" };
    await worker.dispatch("message", { data: { type: "OTHER", payload } });
    expect(worker.self.importScripts).not.toHaveBeenCalled();
    await worker.dispatch("message", { data: { type: "SET_FIREBASE_CONFIG", payload } });
    await worker.dispatch("message", { data: { type: "SET_FIREBASE_CONFIG", payload } });
    expect(worker.self.importScripts).toHaveBeenCalledOnce();
    expect(worker.initializeApp).toHaveBeenCalledWith(payload);
    expect(worker.onBackgroundMessage).toHaveBeenCalledOnce();
    const callback = worker.onBackgroundMessage.mock.calls[0][0] as (value: unknown) => void;
    callback({ data: { title: "합성 알림", body: "본문", notificationId: "n-1" } });
    await vi.waitFor(() => expect(worker.postMessage).toHaveBeenCalledOnce());
    expect(worker.showNotification).toHaveBeenCalledWith(
      "합성 알림",
      expect.objectContaining({
        body: "본문",
        data: expect.objectContaining({ notificationId: "n-1" }),
      }),
    );
  });

  it("can initialize after an import failure", async () => {
    const worker = createWorker();
    worker.self.importScripts.mockImplementationOnce(() => {
      throw new Error("synthetic failure");
    });
    const data = { type: "SET_FIREBASE_CONFIG", payload: { projectId: "synthetic" } };
    await worker.dispatch("message", { data });
    expect(worker.initializeApp).not.toHaveBeenCalled();
    await worker.dispatch("message", { data });
    expect(worker.initializeApp).toHaveBeenCalledOnce();
  });

  it("shows and broadcasts push data, handles text, and opens the notification target", async () => {
    const worker = createWorker();
    await worker.dispatch("push");
    expect(worker.showNotification).not.toHaveBeenCalled();
    await worker.dispatch("push", {
      data: {
        json: () => ({
          notification: { title: "합성 제목", body: "내용" },
          data: { notificationId: "n-2", targetUrl: "/staff/board" },
        }),
      },
    });
    expect(worker.showNotification).toHaveBeenCalledWith(
      "합성 제목",
      expect.objectContaining({
        body: "내용",
        icon: "/icon",
        badge: "/icon",
        data: expect.objectContaining({ notificationId: "n-2", url: "/staff/board" }),
      }),
    );
    expect(worker.postMessage).toHaveBeenCalledWith({
      type: "PWA_NOTIFICATION_RECEIVED",
      payload: expect.objectContaining({ notification: { title: "합성 제목", body: "내용" } }),
    });
    await worker.dispatch("push", {
      data: {
        json: () => {
          throw new Error("not JSON");
        },
        text: () => "텍스트",
      },
    });
    expect(worker.showNotification).toHaveBeenLastCalledWith(
      "새 알림",
      expect.objectContaining({ body: "텍스트" }),
    );
    const close = vi.fn();
    await worker.dispatch("notificationclick", {
      notification: { close, data: { url: "/staff/board" } },
    });
    expect(close).toHaveBeenCalledOnce();
    expect(worker.openWindow).toHaveBeenCalledWith("/staff/board");
    await worker.dispatch("notificationclick", { notification: { close } });
    expect(worker.openWindow).toHaveBeenLastCalledWith("/notifications");
  });
});
